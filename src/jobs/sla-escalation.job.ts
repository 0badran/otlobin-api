import { and, eq, inArray, isNull, lte, sql } from "drizzle-orm";
import { STOP_STATUSES } from "../config/constants.ts";
import { db } from "../db/index.ts";
import { orderStops, parentOrders, stores } from "../db/schema/index.ts";
import { MESSAGES } from "../locales/ar.ts";
import { getPlatformSettingsRow } from "../services/cart-pricing.service.ts";
import {
  emitAndPushToStore,
  logger,
  notifyAdminsStoreNoResponse,
} from "../services/notification.service.ts";
import { processDriverPickupNudges } from "./driver-pickup-nudge.job.ts";

/**
 * The one-minute reminder. It exists for a store that has not opened the stop yet, so a stop that
 * has been opened is never claimed and never stamped: the reminder does not apply to it.
 */
async function claimOneMinuteReminders(cutoff: Date, now: Date) {
  return db.transaction(async (tx) => {
    const locked = await tx
      .select()
      .from(orderStops)
      .where(
        and(
          eq(orderStops.status, STOP_STATUSES.AWAITING_STORE),
          isNull(orderStops.reminder1mSentAt),
          isNull(orderStops.storeViewedAt),
          lte(orderStops.createdAt, cutoff),
        ),
      )
      .for("update", { skipLocked: true })
      .limit(50);

    if (locked.length > 0) {
      await tx
        .update(orderStops)
        .set({ reminder1mSentAt: now, updatedAt: now })
        .where(
          inArray(
            orderStops.id,
            locked.map((stop) => stop.id),
          ),
        );
    }
    return locked;
  });
}

/** The warning before the deadline, once, whether or not the store has opened the stop. */
async function claimThreeMinuteWarnings(cutoff: Date, now: Date) {
  return db.transaction(async (tx) => {
    const locked = await tx
      .select()
      .from(orderStops)
      .where(
        and(
          eq(orderStops.status, STOP_STATUSES.AWAITING_STORE),
          isNull(orderStops.reminder3mSentAt),
          lte(orderStops.createdAt, cutoff),
        ),
      )
      .for("update", { skipLocked: true })
      .limit(50);

    if (locked.length > 0) {
      await tx
        .update(orderStops)
        .set({ reminder3mSentAt: now, updatedAt: now })
        .where(
          inArray(
            orderStops.id,
            locked.map((stop) => stop.id),
          ),
        );
    }
    return locked;
  });
}

/**
 * Claims stops whose SLA window has expired without a store response and stamps
 * `adminSlaNotifiedAt` so each stop notifies admins at most once. The stop remains `awaiting_store`
 * so the store may still respond late or an admin may manually reassign it.
 */
async function claimAdminSlaEscalations(now: Date) {
  return db.transaction(async (tx) => {
    const locked = await tx
      .select({
        stopId: orderStops.id,
        stopCode: orderStops.stopCode,
        parentOrderId: orderStops.parentOrderId,
        orderNumber: parentOrders.orderNumber,
        storeId: orderStops.storeId,
        storeName: stores.name,
        storePhone: stores.phone,
        slaDeadlineAt: orderStops.slaDeadlineAt,
        createdAt: orderStops.createdAt,
        replacementAttempt: orderStops.replacementAttempt,
      })
      .from(orderStops)
      .innerJoin(parentOrders, eq(orderStops.parentOrderId, parentOrders.id))
      .innerJoin(stores, eq(orderStops.storeId, stores.id))
      .where(
        and(
          eq(orderStops.status, STOP_STATUSES.AWAITING_STORE),
          isNull(orderStops.adminSlaNotifiedAt),
          lte(orderStops.slaDeadlineAt, now),
        ),
      )
      .for("update", { skipLocked: true, of: orderStops })
      .limit(50);

    if (locked.length === 0) {
      return [];
    }

    await tx
      .update(orderStops)
      .set({ adminSlaNotifiedAt: now, updatedAt: now })
      .where(
        inArray(
          orderStops.id,
          locked.map((stop) => stop.stopId),
        ),
      );

    const storeTimeoutCounts = new Map<number, number>();
    for (const stop of locked) {
      storeTimeoutCounts.set(stop.storeId, (storeTimeoutCounts.get(stop.storeId) ?? 0) + 1);
    }
    for (const [storeId, count] of storeTimeoutCounts) {
      await tx
        .update(stores)
        .set({ timeoutCount: sql`${stores.timeoutCount} + ${count}` })
        .where(eq(stores.id, storeId));
    }

    return locked;
  });
}

/**
 * PostgreSQL-backed SLA poller using FOR UPDATE SKIP LOCKED. Three things it owns:
 *
 * 1. The one-minute nudge to a store that has not opened the stop yet.
 * 2. The warning before the deadline, once, whether or not the store has opened the stop.
 * 3. After the full SLA deadline expires with no answer, notifying platform admins only (once per
 *    stop) while leaving the stop awaiting_store so the store can still answer or an admin can
 *    manually reassign it to the next matching store.
 */
export async function processPendingSlaEscalations(now: Date = new Date()): Promise<{
  reminders1m: number;
  deadlineWarnings: number;
  adminSlaAlerts: number;
  driverPickupNudges: number;
}> {
  let reminders1m = 0;
  let reminders3m = 0;

  const settings = await getPlatformSettingsRow();

  // 1. One-minute reminder, only while the store has not opened the stop.
  const oneMinAgo = new Date(now.getTime() - 60 * 1000);
  const due1m = await claimOneMinuteReminders(oneMinAgo, now);

  for (const stop of due1m) {
    reminders1m += 1;
    await emitAndPushToStore(
      stop.storeId,
      "store:sla_reminder_1m",
      { stopId: stop.id, stopCode: stop.stopCode },
      {
        title: MESSAGES.notifications.storeSlaReminder1mTitle,
        body: MESSAGES.notifications.storeSlaReminder1mBody(stop.stopCode),
        highPrioritySound: true,
      },
    );
  }

  // 2. The warning before the deadline. With a five-minute window it lands at three minutes; a
  // shorter window warns a minute before its end instead of at the deadline itself.
  const warnAtMinutes = Math.min(3, Math.max(1, settings.storeSlaMinutes - 1));
  const warnCutoff = new Date(now.getTime() - warnAtMinutes * 60 * 1000);
  const dueWarn = await claimThreeMinuteWarnings(warnCutoff, now);

  for (const stop of dueWarn) {
    reminders3m += 1;
    const minutesLeft = Math.max(
      1,
      Math.round((stop.slaDeadlineAt.getTime() - now.getTime()) / 60000),
    );
    await emitAndPushToStore(
      stop.storeId,
      "store:sla_deadline_warning",
      {
        stopId: stop.id,
        stopCode: stop.stopCode,
        minutesLeft,
        slaDeadlineAt: stop.slaDeadlineAt,
      },
      {
        title: MESSAGES.notifications.storeSlaDeadlineWarningTitle,
        body: MESSAGES.notifications.storeSlaDeadlineWarningBody(stop.stopCode, minutesLeft),
        highPrioritySound: true,
      },
    );
  }

  // 3. Full SLA window expired: notify admins only; do not auto-reject or reassign the stop.
  const dueAdminAlerts = await claimAdminSlaEscalations(now);

  for (const alert of dueAdminAlerts) {
    const minutesWaited = Math.max(
      1,
      Math.round((now.getTime() - alert.createdAt.getTime()) / 60000),
    );
    await notifyAdminsStoreNoResponse({
      stopId: alert.stopId,
      stopCode: alert.stopCode,
      parentOrderId: alert.parentOrderId,
      orderNumber: alert.orderNumber,
      storeId: alert.storeId,
      storeName: alert.storeName,
      storePhone: alert.storePhone,
      slaDeadlineAt: alert.slaDeadlineAt,
      minutesWaited,
      replacementAttempt: alert.replacementAttempt,
    });
  }

  // 4. Driver assigned but nothing collected: the company is nudged, and only the company.
  const driverPickupNudges = await processDriverPickupNudges(now);

  return {
    reminders1m,
    deadlineWarnings: reminders3m,
    adminSlaAlerts: dueAdminAlerts.length,
    driverPickupNudges,
  };
}

let intervalHandle: NodeJS.Timeout | null = null;

export function startSlaEscalationPoller(intervalMs = 15_000): void {
  if (intervalHandle) {
    return;
  }
  intervalHandle = setInterval(() => {
    processPendingSlaEscalations().catch((err) => {
      logger.error({ err }, "SLA escalation poller iteration failed");
    });
  }, intervalMs);
}

export function stopSlaEscalationPoller(): void {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
}
