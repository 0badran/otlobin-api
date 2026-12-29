import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import {
  BRAND_NAME_AR,
  LEDGER_ENTRY_TYPES,
  OTP_TYPES,
  PARENT_ORDER_STATUSES,
  STOP_CANCEL_REASONS,
  STOP_STATUSES,
} from "../../config/constants.ts";
import { db, type DbTransaction } from "../../db/index.ts";
import {
  driverProfiles,
  financialLedger,
  orderItems,
  orderStatusHistory,
  orderStops,
  parentOrders,
  stores,
  users,
} from "../../db/schema/index.ts";
import { stopOtpVerifyLimiter } from "../../middlewares/rate-limit.middleware.ts";
import { validate } from "../../middlewares/validate.middleware.ts";
import {
  announceStopRejection,
  emitAndPushToUser,
  notifyCustomerItemDecisionResolved,
  notifyCustomerStoreRemoved,
  notifyOrderStatusChanged,
} from "../../services/notification.service.ts";
import { rejectStopWithReplacement } from "../orders/replacement.service.ts";
import {
  applyStopItemUnavailability,
  recomputeStopTotals,
  type UnavailabilityOutcome,
} from "../../services/substitution.service.ts";
import { getPlatformSettingsRow } from "../../services/cart-pricing.service.ts";
import {
  isStopDropped,
  listReturnedStops,
  revokePendingStopPickupOtps,
  syncParentOrderTotalsAndState,
  verifyStopOtpRecord,
} from "../../services/order-lifecycle.service.ts";
import { MESSAGES } from "../../locales/ar.ts";
import { badRequest, notFound } from "../../utils/errors.ts";
import {
  acceptStopBody,
  getStoreId,
  otpBody,
  reasonBody,
  shortageBody,
  stopIdParam,
  storeReturnsQuerySchema,
} from "./store.schema.ts";

export const storeStopsRouter = Router();

/**
 * Projects an order stop down to the store's own data, stripping internal platform commission
 * and multi-store sequence / replacement metadata (`sequenceOrder`, `replacementAttempt`).
 */
export function stripStopCommission<
  T extends {
    commissionPiasters: number;
    sequenceOrder: number;
    replacementAttempt: number;
  },
>(stop: T) {
  const {
    commissionPiasters: _commission,
    sequenceOrder: _sequenceOrder,
    replacementAttempt: _replacementAttempt,
    ...safeStop
  } = stop;
  return safeStop;
}

export function stripItemCommission<
  T extends {
    commissionPiasters: number;
    commissionRateBpsSnapshot: number;
    notes: string | null;
  },
>(item: T) {
  const {
    commissionPiasters: _commission,
    commissionRateBpsSnapshot: _rate,
    notes: _notes,
    ...safeItem
  } = item;
  return safeItem;
}

/**
 * Projects a parent order down to the minimal non-financial fields a store may see.
 * Strictly excludes platform commission, customer payment totals, delivery fees, debt,
 * multi-store counts/totals, idempotency payload, customer ID, and address snapshot.
 */
export function toStoreParentOrderSummary(
  order: Pick<
    typeof parentOrders.$inferSelect,
    | "id"
    | "orderNumber"
    | "status"
    | "substitutionPreference"
    | "driverId"
    | "selfCancelLockedAt"
    | "estimatedDeliveryAt"
    | "deliveredAt"
    | "cancelledAt"
    | "cancelReason"
    | "createdAt"
    | "updatedAt"
  >,
) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    substitutionPreference: order.substitutionPreference,
    driverId: order.driverId,
    selfCancelLockedAt: order.selfCancelLockedAt,
    estimatedDeliveryAt: order.estimatedDeliveryAt,
    deliveredAt: order.deliveredAt,
    cancelledAt: order.cancelledAt,
    cancelReason: order.cancelReason,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

async function lockOwnedStoreStop(tx: DbTransaction, stopId: number, storeId: number) {
  const [stop] = await tx
    .select()
    .from(orderStops)
    .where(and(eq(orderStops.id, stopId), eq(orderStops.storeId, storeId)))
    .for("update");
  if (!stop) throw notFound(MESSAGES.common.stopNotFound);
  return stop;
}

storeStopsRouter.get("/stops", async (req, res) => {
  const storeId = getStoreId(req);
  const stops = await db
    .select({ stop: orderStops, parentOrder: parentOrders })
    .from(orderStops)
    .innerJoin(parentOrders, eq(orderStops.parentOrderId, parentOrders.id))
    .where(eq(orderStops.storeId, storeId))
    .orderBy(desc(orderStops.createdAt))
    .limit(50);

  const stopIds = stops.map((s) => s.stop.id);
  const items =
    stopIds.length > 0
      ? await db.select().from(orderItems).where(inArray(orderItems.orderStopId, stopIds))
      : [];

  const driverIds = [
    ...new Set(stops.map((s) => s.parentOrder.driverId).filter((id): id is number => id !== null)),
  ];
  const drivers =
    driverIds.length > 0
      ? await db.select().from(driverProfiles).where(inArray(driverProfiles.userId, driverIds))
      : [];
  const driverMap = new Map(drivers.map((d) => [d.userId, d]));

  res.json({
    stops: stops.map((s) => {
      const driver = s.parentOrder.driverId ? driverMap.get(s.parentOrder.driverId) : null;
      return {
        ...stripStopCommission(s.stop),
        orderNumber: s.parentOrder.orderNumber,
        parentStatus: s.parentOrder.status,
        items: items.filter((i) => i.orderStopId === s.stop.id).map(stripItemCommission),
        driverStatus: s.parentOrder.driverId
          ? {
              assigned: true,
              driverId: s.parentOrder.driverId,
              vehicleType: driver?.vehicleType ?? null,
              currentLat: driver?.currentLat ?? null,
              currentLng: driver?.currentLng ?? null,
              arrivedAt: s.stop.driverArrivedAt,
            }
          : { assigned: false },
      };
    }),
  });
});

/** Tells the customer what happened to each item the store could not supply. */
async function announceItemOutcomes(input: {
  order: typeof parentOrders.$inferSelect;
  storeName: string;
  stopId: number;
  outcome: UnavailabilityOutcome;
}) {
  for (const applied of input.outcome.applied) {
    await notifyCustomerItemDecisionResolved({
      customerId: input.order.customerId,
      parentOrderId: input.order.id,
      orderNumber: input.order.orderNumber,
      itemName: applied.itemName,
      outcome: "substituted",
      chargedUnitPricePiasters: applied.chargedUnitPricePiasters,
      quantity: applied.quantity,
    });
  }

  for (const refunded of input.outcome.refunded) {
    await notifyCustomerItemDecisionResolved({
      customerId: input.order.customerId,
      parentOrderId: input.order.id,
      orderNumber: input.order.orderNumber,
      itemName: refunded.itemName,
      outcome: "refunded",
      chargedUnitPricePiasters: 0,
      quantity: refunded.quantity,
    });
  }
}

/**
 * The store's answer. An empty list is a full acceptance. A list covering half the stop's value or
 * more is not a partial answer at all: the store cannot supply this stop, so the stop is rejected
 * and the platform looks for another store. Below half, the listed items go through the order's
 * stored preference and the rest of the stop is accepted.
 */
/**
 * One stop, as the store opens it. The first look is stamped here and nowhere else: the one-minute
 * reminder is for a store that has not seen the order yet, so opening it is what silences it.
 */
storeStopsRouter.get(
  "/stops/:stopId",
  validate({ params: stopIdParam }),
  async (req, res) => {
    const storeId = getStoreId(req);
    const stopId = Number(req.params.stopId);

    const stop = await db.transaction(async (tx) => {
      const row = await lockOwnedStoreStop(tx, stopId, storeId);
      if (row.storeViewedAt === null) {
        await tx
          .update(orderStops)
          .set({ storeViewedAt: new Date() })
          .where(eq(orderStops.id, stopId));
      }
      const [parent] = await tx
        .select()
        .from(parentOrders)
        .where(eq(parentOrders.id, row.parentOrderId));
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderStopId, stopId));
      return {
        ...stripStopCommission(row),
        storeViewedAt: row.storeViewedAt ?? new Date(),
        parentOrder: parent ? toStoreParentOrderSummary(parent) : null,
        items: items.map(stripItemCommission),
      };
    });

    res.json({ stop });
  },
);

storeStopsRouter.post(
  "/stops/:stopId/accept",
  validate({ params: stopIdParam, body: acceptStopBody }),
  async (req, res) => {
    const storeId = getStoreId(req);
    const stopId = Number(req.params.stopId);
    const { unavailableItems } = req.body as z.infer<typeof acceptStopBody>;

    const outcome = await db.transaction(async (tx) => {
      const stop = await lockOwnedStoreStop(tx, stopId, storeId);
      if (stop.status !== STOP_STATUSES.AWAITING_STORE) {
        throw badRequest(MESSAGES.store.stopNotAwaitingConfirmation, "INVALID_STOP_STATE");
      }

      const [order] = await tx
        .select()
        .from(parentOrders)
        .where(eq(parentOrders.id, stop.parentOrderId))
        .for("update");
      if (!order) throw notFound(MESSAGES.common.orderNotFound);

      const settings = await getPlatformSettingsRow(tx);
      const now = new Date();
      const [store] = await tx
        .select({ name: stores.name })
        .from(stores)
        .where(eq(stores.id, storeId));
      const storeName = store?.name ?? "";

      if (unavailableItems.length > 0) {
        const items = await tx
          .select()
          .from(orderItems)
          .where(eq(orderItems.orderStopId, stopId));
        const unavailableValue = unavailableItems.reduce((sum, input) => {
          const item = items.find((row) => row.id === input.orderItemId);
          return sum + (item && !item.isRemovedByStore ? item.totalPricePiasters : 0);
        }, 0);

        // Half of the stop or more: this is a rejection wearing a partial answer.
        if (unavailableValue * 2 >= stop.subtotalPiasters) {
          const rejection = await rejectStopWithReplacement(tx, {
            order,
            stop,
            replacementAttempts: settings.storeReplacementAttempts,
            fallbackCommissionBps: settings.fallbackCommissionBps,
            storeSlaMinutes: settings.storeSlaMinutes,
            reason: MESSAGES.store.halfItemsUnavailableReason,
            reasonCode: STOP_CANCEL_REASONS.STORE_REJECTED,
            now,
            actorUserId: req.user!.id,
            actorRole: req.user!.role,
          });
          return { kind: "rejected" as const, rejection };
        }
      }

      const unavailability =
        unavailableItems.length > 0
          ? await applyStopItemUnavailability(tx, { order, stop, unavailableItems, now })
          : null;

      await tx
        .update(orderStops)
        .set({ status: STOP_STATUSES.ACCEPTED, respondedAt: now, updatedAt: now })
        .where(eq(orderStops.id, stopId));

      if (order.selfCancelLockedAt === null) {
        await tx
          .update(parentOrders)
          .set({ selfCancelLockedAt: now, updatedAt: now })
          .where(eq(parentOrders.id, stop.parentOrderId));
      }

      await tx.insert(orderStatusHistory).values({
        parentOrderId: stop.parentOrderId,
        orderStopId: stopId,
        actorUserId: req.user!.id,
        actorRole: req.user!.role,
        fromStatus: stop.status,
        toStatus: STOP_STATUSES.ACCEPTED,
        note: unavailability
          ? `Accepted with ${unavailability.applied.length + unavailability.refunded.length} item(s) unavailable`
          : "Accepted in full",
      });

      await recomputeStopTotals(tx, stopId, now);

      const sync = await syncParentOrderTotalsAndState(tx, stop.parentOrderId, {
        actorUserId: req.user!.id,
        actorRole: req.user!.role,
        now,
      });

      return { kind: "accepted" as const, sync, unavailability, storeName };
    });

    if (outcome.kind === "rejected") {
      await announceStopRejection(outcome.rejection);
      res.json({ order: toStoreParentOrderSummary(outcome.rejection.order), rejected: true });
      return;
    }

    if (outcome.unavailability) {
      await announceItemOutcomes({
        order: outcome.sync.order,
        storeName: outcome.storeName,
        stopId,
        outcome: outcome.unavailability,
      });
    }

    if (outcome.sync.newStatus === PARENT_ORDER_STATUSES.READY_FOR_DRIVER) {
      await notifyOrderStatusChanged({
        status: PARENT_ORDER_STATUSES.READY_FOR_DRIVER,
        previousStatus: outcome.sync.previousStatus,
        order: outcome.sync.order,
        notifyCustomer: true,
      });
    }

    res.json({ order: toStoreParentOrderSummary(outcome.sync.order) });
  },
);

/**
 * A shortage after the store accepted, reported item by item with whatever it offers in place of
 * each. The order keeps moving; only the affected lines wait on the customer's stored preference.
 */
storeStopsRouter.post(
  "/stops/:stopId/report-shortage",
  validate({ params: stopIdParam, body: shortageBody }),
  async (req, res) => {
    const storeId = getStoreId(req);
    const stopId = Number(req.params.stopId);
    const { unavailableItems } = req.body as z.infer<typeof shortageBody>;

    const outcome = await db.transaction(async (tx) => {
      const stop = await lockOwnedStoreStop(tx, stopId, storeId);
      if (
        stop.status !== STOP_STATUSES.ACCEPTED &&
        stop.status !== STOP_STATUSES.DRIVER_ARRIVED
      ) {
        throw badRequest(
          MESSAGES.store.shortageInvalidState,
          "INVALID_STOP_STATE",
        );
      }

      const [order] = await tx
        .select()
        .from(parentOrders)
        .where(eq(parentOrders.id, stop.parentOrderId))
        .for("update");
      if (!order) throw notFound(MESSAGES.common.orderNotFound);

      const now = new Date();
      const [store] = await tx
        .select({ name: stores.name })
        .from(stores)
        .where(eq(stores.id, storeId));
      const storeName = store?.name ?? "";

      const unavailability = await applyStopItemUnavailability(tx, {
        order,
        stop,
        unavailableItems,
        now,
      });
      const updatedStop = await recomputeStopTotals(tx, stopId, now);

      // Nothing is left at this store: it supplied nothing, so its part comes off the order.
      let dropped = false;
      if (updatedStop.subtotalPiasters === 0) {
        dropped = true;
        await tx
          .update(orderStops)
          .set({
            status: STOP_STATUSES.REJECTED,
            customerResolutionPending: false,
            cancelReason: "عدم توفر جميع الأصناف في المتجر",
            cancelReasonCode: STOP_CANCEL_REASONS.STORE_SHORT,
            updatedAt: now,
          })
          .where(eq(orderStops.id, stopId));
        await revokePendingStopPickupOtps(tx, [stopId], { now });
      }

      const sync = await syncParentOrderTotalsAndState(tx, stop.parentOrderId, {
        actorUserId: req.user!.id,
        actorRole: req.user!.role,
        note: dropped
          ? `Store ${storeName} came up short on every item`
          : `Store ${storeName} reported a shortage`,
        cancelReason: "عدم توفر جميع الأصناف في المتجر",
        now,
      });

      return { sync, unavailability, storeName, dropped };
    });

    await announceItemOutcomes({
      order: outcome.sync.order,
      storeName: outcome.storeName,
      stopId,
      outcome: outcome.unavailability,
    });

    if (outcome.dropped) {
      if (outcome.sync.newStatus === PARENT_ORDER_STATUSES.CANCELLED) {
        await notifyOrderStatusChanged({
          status: PARENT_ORDER_STATUSES.CANCELLED,
          previousStatus: outcome.sync.previousStatus,
          order: outcome.sync.order,
          stopId,
        });
      } else {
        await notifyCustomerStoreRemoved({
          customerId: outcome.sync.order.customerId,
          parentOrderId: outcome.sync.order.id,
          orderNumber: outcome.sync.order.orderNumber,
          storeName: outcome.storeName,
          totalCustomerDuePiasters: outcome.sync.order.totalCustomerDuePiasters,
        });
        if (outcome.sync.newStatus === PARENT_ORDER_STATUSES.OUT_FOR_DELIVERY) {
          await notifyOrderStatusChanged({
            status: PARENT_ORDER_STATUSES.OUT_FOR_DELIVERY,
            previousStatus: outcome.sync.previousStatus,
            order: outcome.sync.order,
            source: "stop_updated",
            stopId,
          });
        } else if (outcome.sync.order.driverId) {
          await emitAndPushToUser(outcome.sync.order.driverId, "order:updated", {
            parentOrderId: outcome.sync.order.id,
            stopId,
            status: outcome.sync.newStatus,
          });
        }
      }
    }

    if (outcome.sync.newStatus === PARENT_ORDER_STATUSES.READY_FOR_DRIVER) {
      await notifyOrderStatusChanged({
        status: PARENT_ORDER_STATUSES.READY_FOR_DRIVER,
        previousStatus: outcome.sync.previousStatus,
        order: outcome.sync.order,
      });
    }

    res.json({ order: toStoreParentOrderSummary(outcome.sync.order) });
  },
);

/**
 * The store refuses the stop. The stop is paid nothing and earns no commission, and the platform
 * looks for another store of the same category that carries the same items at no higher a price.
 * When one is found the stop moves there; when none is, the part comes off the order and the rest
 * carries on. The customer is told either way and is never asked.
 */
storeStopsRouter.post(
  "/stops/:stopId/reject",
  validate({ params: stopIdParam, body: reasonBody }),
  async (req, res) => {
    const storeId = getStoreId(req);
    const stopId = Number(req.params.stopId);
    const { reason } = req.body as z.infer<typeof reasonBody>;

    const rejection = await db.transaction(async (tx) => {
      const stop = await lockOwnedStoreStop(tx, stopId, storeId);
      if (stop.status !== STOP_STATUSES.AWAITING_STORE) {
        throw badRequest(MESSAGES.store.stopCannotBeRejected, "INVALID_STOP_STATE");
      }

      const [order] = await tx
        .select()
        .from(parentOrders)
        .where(eq(parentOrders.id, stop.parentOrderId))
        .for("update");
      if (!order) throw notFound(MESSAGES.common.orderNotFound);

      const settings = await getPlatformSettingsRow(tx);
      await tx
        .update(stores)
        .set({ rejectedCount: sql`${stores.rejectedCount} + 1` })
        .where(eq(stores.id, storeId));

      return rejectStopWithReplacement(tx, {
        order,
        stop,
        replacementAttempts: settings.storeReplacementAttempts,
        fallbackCommissionBps: settings.fallbackCommissionBps,
        storeSlaMinutes: settings.storeSlaMinutes,
        reason: reason ?? MESSAGES.store.defaultRejectReason,
        reasonCode: STOP_CANCEL_REASONS.STORE_REJECTED,
        now: new Date(),
        actorUserId: req.user!.id,
        actorRole: req.user!.role,
      });
    });

    await announceStopRejection(rejection);
    res.json({
      order: toStoreParentOrderSummary(rejection.order),
      replaced: rejection.replacement !== null,
    });
  },
);

storeStopsRouter.post(
  "/stops/:stopId/emergency-cancel",
  validate({ params: stopIdParam, body: reasonBody }),
  async (req, res) => {
    const storeId = getStoreId(req);
    const stopId = Number(req.params.stopId);
    const { reason } = req.body as z.infer<typeof reasonBody>;

    const outcome = await db.transaction(async (tx) => {
      const stop = await lockOwnedStoreStop(tx, stopId, storeId);
      if (stop.status !== STOP_STATUSES.ACCEPTED && stop.status !== STOP_STATUSES.DRIVER_ARRIVED) {
        throw badRequest(MESSAGES.store.emergencyCancelBeforePickupOnly, "INVALID_STOP_STATE");
      }

      await tx
        .update(stores)
        .set({ emergencyCancelCount: sql`${stores.emergencyCancelCount} + 1` })
        .where(eq(stores.id, storeId));

      await tx
        .update(orderStops)
        .set({
          status: STOP_STATUSES.EMERGENCY_CANCELLED,
          customerResolutionPending: false,
          subtotalPiasters: 0,
          commissionPiasters: 0,
          driverPayStorePiasters: 0,
          cancelReason: reason ?? MESSAGES.store.defaultEmergencyCancelReason,
          updatedAt: new Date(),
        })
        .where(eq(orderStops.id, stopId));

      return syncParentOrderTotalsAndState(tx, stop.parentOrderId, {
        actorUserId: req.user!.id,
        actorRole: req.user!.role,
        note: reason ?? "Emergency cancel",
        cancelReason: reason ?? MESSAGES.store.defaultEmergencyCancelReason,
      });
    });

    if (outcome.newStatus === PARENT_ORDER_STATUSES.CANCELLED) {
      await notifyOrderStatusChanged({
        status: PARENT_ORDER_STATUSES.CANCELLED,
        previousStatus: outcome.previousStatus,
        order: outcome.order,
        stopId,
      });
    } else if (outcome.newStatus === PARENT_ORDER_STATUSES.OUT_FOR_DELIVERY) {
      await notifyOrderStatusChanged({
        status: PARENT_ORDER_STATUSES.OUT_FOR_DELIVERY,
        previousStatus: outcome.previousStatus,
        order: outcome.order,
        source: "stop_updated",
        stopId,
        notifyCustomerEmergencyUpdate: true,
      });
    } else {
      await emitAndPushToUser(
        outcome.order.customerId,
        "order:updated",
        { parentOrderId: outcome.order.id, status: outcome.newStatus },
        {
          title: `${BRAND_NAME_AR} - تحديث على طلبك`,
          body: `حدث إلغاء طارئ في أحد المحلات؛ تم تحديث الفاتورة إلى ${outcome.order.totalCustomerDuePiasters / 100} ج.`,
        },
      );
      if (outcome.order.driverId) {
        await emitAndPushToUser(outcome.order.driverId, "order:updated", {
          parentOrderId: outcome.order.id,
          stopId,
          status: outcome.newStatus,
        });
      }
    }

    if (outcome.newStatus === PARENT_ORDER_STATUSES.READY_FOR_DRIVER) {
      await notifyOrderStatusChanged({
        status: PARENT_ORDER_STATUSES.READY_FOR_DRIVER,
        previousStatus: outcome.previousStatus,
        order: outcome.order,
      });
    }

    res.json({ order: toStoreParentOrderSummary(outcome.order) });
  },
);

storeStopsRouter.post(
  "/stops/:stopId/verify-pickup",
  stopOtpVerifyLimiter,
  validate({ params: stopIdParam, body: otpBody }),
  async (req, res) => {
    const storeId = getStoreId(req);
    const stopId = Number(req.params.stopId);
    const { code } = req.body as z.infer<typeof otpBody>;

    const result = await db.transaction(async (tx) => {
      const stop = await lockOwnedStoreStop(tx, stopId, storeId);
      if (stop.status !== STOP_STATUSES.DRIVER_ARRIVED) {
        throw badRequest(MESSAGES.store.driverNotArrived, "DRIVER_NOT_ARRIVED");
      }

      const now = new Date();
      const otp = await verifyStopOtpRecord(tx, stopId, OTP_TYPES.PICKUP, code, now);
      const [payoutStop] = await tx
        .select({ driverPayStorePiasters: orderStops.driverPayStorePiasters })
        .from(orderStops)
        .where(eq(orderStops.id, stopId));

      await tx
        .update(orderStops)
        .set({ status: STOP_STATUSES.PICKED_UP, pickedUpAt: now, updatedAt: now })
        .where(eq(orderStops.id, stopId));

      await tx.insert(financialLedger).values({
        parentOrderId: stop.parentOrderId,
        orderStopId: stop.id,
        storeId: stop.storeId,
        driverId: otp.driverId,
        accountScope: "store",
        entryType: LEDGER_ENTRY_TYPES.STORE_PAYOUT_CASH,
        amountPiasters: payoutStop?.driverPayStorePiasters ?? stop.driverPayStorePiasters,
        note: `Driver paid store on pickup for stop ${stop.stopCode}`,
      });

      const [parent] = await tx
        .select()
        .from(parentOrders)
        .where(eq(parentOrders.id, stop.parentOrderId))
        .for("update");

      const allStops = await tx
        .select()
        .from(orderStops)
        .where(eq(orderStops.parentOrderId, stop.parentOrderId));

      const activeStops = allStops.filter((s) => !isStopDropped(s.status));
      const allPickedUp = activeStops.every((s) => s.status === STOP_STATUSES.PICKED_UP);
      const nextParentStatus = allPickedUp
        ? PARENT_ORDER_STATUSES.OUT_FOR_DELIVERY
        : PARENT_ORDER_STATUSES.IN_PICKUP;

      const [updatedParent] = await tx
        .update(parentOrders)
        .set({
          status: nextParentStatus,
          selfCancelLockedAt: parent.selfCancelLockedAt ?? now,
          updatedAt: now,
        })
        .where(eq(parentOrders.id, parent.id))
        .returning();

      await tx.insert(orderStatusHistory).values({
        parentOrderId: parent.id,
        orderStopId: stopId,
        actorUserId: req.user!.id,
        actorRole: req.user!.role,
        fromStatus: parent.status,
        toStatus: nextParentStatus,
        note: allPickedUp ? "All stops picked up; out for delivery" : "Stop picked up",
      });

      return { parent: updatedParent, previousStatus: parent.status, allPickedUp };
    });

    if (result.allPickedUp) {
      await notifyOrderStatusChanged({
        status: PARENT_ORDER_STATUSES.OUT_FOR_DELIVERY,
        previousStatus: result.previousStatus,
        order: result.parent,
        source: "verify_pickup",
        stopId,
      });
    } else {
      await notifyOrderStatusChanged({
        status: PARENT_ORDER_STATUSES.IN_PICKUP,
        previousStatus: result.previousStatus,
        order: result.parent,
        stopId,
      });
    }

    res.json({ order: toStoreParentOrderSummary(result.parent) });
  },
);

storeStopsRouter.post(
  "/stops/:stopId/verify-return",
  stopOtpVerifyLimiter,
  validate({ params: stopIdParam, body: otpBody }),
  async (req, res) => {
    const storeId = getStoreId(req);
    const stopId = Number(req.params.stopId);
    const { code } = req.body as z.infer<typeof otpBody>;

    const result = await db.transaction(async (tx) => {
      const stop = await lockOwnedStoreStop(tx, stopId, storeId);
      if (stop.status !== STOP_STATUSES.RETURNING) {
        throw badRequest(MESSAGES.store.stopNotReturning, "INVALID_STOP_STATE");
      }

      const now = new Date();
      const otp = await verifyStopOtpRecord(tx, stopId, OTP_TYPES.RETURN, code, now);

      await tx
        .update(orderStops)
        .set({ status: STOP_STATUSES.RETURNED, returnedAt: now, updatedAt: now })
        .where(eq(orderStops.id, stopId));

      await tx.insert(financialLedger).values({
        parentOrderId: stop.parentOrderId,
        orderStopId: stop.id,
        storeId: stop.storeId,
        driverId: otp.driverId,
        accountScope: "store",
        entryType: LEDGER_ENTRY_TYPES.STORE_PAYOUT_REVERSED,
        amountPiasters: -stop.driverPayStorePiasters,
        note: `Store refunded cash to driver upon return OTP for stop ${stop.stopCode}`,
      });

      // Goods that come back after the order was delivered take the platform's commission with
      // them: the accrual is reversed for this stop, so the shipping company owes nothing on goods
      // the customer never kept. A return before delivery has no accrual yet, so nothing is written.
      const [deliveredParent] = await tx
        .select({ status: parentOrders.status, driverId: parentOrders.driverId })
        .from(parentOrders)
        .where(eq(parentOrders.id, stop.parentOrderId));

      if (
        deliveredParent?.status === PARENT_ORDER_STATUSES.DELIVERED &&
        stop.commissionPiasters > 0
      ) {
        const [returnedDriver] = deliveredParent.driverId
          ? await tx
              .select({ shippingCompanyId: users.shippingCompanyId })
              .from(users)
              .where(eq(users.id, deliveredParent.driverId))
          : [];
        await tx.insert(financialLedger).values({
          parentOrderId: stop.parentOrderId,
          orderStopId: stop.id,
          storeId: stop.storeId,
          driverId: deliveredParent.driverId ?? otp.driverId,
          shippingCompanyId: returnedDriver?.shippingCompanyId ?? null,
          accountScope: "platform",
          entryType: LEDGER_ENTRY_TYPES.COMMISSION_REVERSED_RETURN,
          amountPiasters: -stop.commissionPiasters,
          note: `Platform commission reversed for returned stop ${stop.stopCode}`,
        });
      }

      await tx.insert(orderStatusHistory).values({
        parentOrderId: stop.parentOrderId,
        orderStopId: stop.id,
        actorUserId: req.user!.id,
        actorRole: req.user!.role,
        fromStatus: STOP_STATUSES.RETURNING,
        toStatus: STOP_STATUSES.RETURNED,
        note: "Store verified return OTP and refunded cash to driver",
      });

      const remainingReturning = await tx
        .select()
        .from(orderStops)
        .where(
          and(
            eq(orderStops.parentOrderId, stop.parentOrderId),
            eq(orderStops.status, STOP_STATUSES.RETURNING),
          ),
        );

      let updatedParent = null;
      if (remainingReturning.length === 0) {
        const [p] = await tx
          .update(parentOrders)
          .set({ status: PARENT_ORDER_STATUSES.RETURNED, updatedAt: now })
          .where(eq(parentOrders.id, stop.parentOrderId))
          .returning();
        updatedParent = p;

        await tx.insert(orderStatusHistory).values({
          parentOrderId: stop.parentOrderId,
          actorUserId: req.user!.id,
          actorRole: req.user!.role,
          fromStatus: PARENT_ORDER_STATUSES.RETURNING,
          toStatus: PARENT_ORDER_STATUSES.RETURNED,
          note: "All returning stops verified and returned",
        });
      }

      return { stopId, updatedParent, previousStatus: deliveredParent?.status ?? null };
    });

    if (result.updatedParent) {
      await notifyOrderStatusChanged({
        status: PARENT_ORDER_STATUSES.RETURNED,
        previousStatus: result.previousStatus,
        order: result.updatedParent,
      });
    }

    res.json({
      stopId: result.stopId,
      updatedParent: result.updatedParent ? toStoreParentOrderSummary(result.updatedParent) : null,
    });
  },
);

storeStopsRouter.get(
  "/returns",
  validate({ query: storeReturnsQuerySchema }),
  async (req, res) => {
    const storeId = getStoreId(req);
    const filters = req.validatedQuery as z.infer<typeof storeReturnsQuerySchema>;
    const returns = await listReturnedStops(db, { ...filters, storeId });
    res.json({ returns });
  },
);

storeStopsRouter.get("/stats", async (req, res) => {
  const storeId = getStoreId(req);
  const [store] = await db.select().from(stores).where(eq(stores.id, storeId));
  if (!store) throw notFound(MESSAGES.common.storeNotFound);

  const [totals] = await db
    .select({
      completedStops: sql<number>`count(*) filter (where ${orderStops.status} = 'picked_up' and ${parentOrders.status} = 'delivered')::int`,
      grossSalesPiasters: sql<number>`coalesce(sum(${orderStops.subtotalPiasters}) filter (where ${parentOrders.status} = 'delivered'), 0)::int`,
      returnedStops: sql<number>`count(*) filter (where ${orderStops.status} = 'returned')::int`,
    })
    .from(orderStops)
    .innerJoin(parentOrders, eq(orderStops.parentOrderId, parentOrders.id))
    .where(and(eq(orderStops.storeId, storeId), ne(orderStops.status, STOP_STATUSES.CUSTOMER_CANCELLED)));

  res.json({
    stats: {
      ...totals,
      rejectedCount: store.rejectedCount,
      timeoutCount: store.timeoutCount,
      emergencyCancelCount: store.emergencyCancelCount,
      ratingAvg: store.ratingAvg,
      ratingCount: store.ratingCount,
    },
  });
});
