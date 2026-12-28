import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getMessaging, type Messaging } from "firebase-admin/messaging";
import { and, eq, inArray } from "drizzle-orm";
import pino from "pino";
import { env } from "../config/env.ts";
import {
  BRAND_NAME,
  BRAND_NAME_AR,
  DELIVERY_FAILURE_REASONS,
  PARENT_ORDER_STATUSES,
  USER_ROLES,
  type ParentOrderStatus,
} from "../config/constants.ts";
import { db } from "../db/index.ts";
import {
  deviceTokens,
  notifications,
  orderStops,
  parentOrders,
  stores,
  storeUsers,
  users,
} from "../db/schema/index.ts";
import { getSocketIO } from "../realtime/socket.ts";
import { isStopDropped } from "./order-lifecycle.service.ts";
import { orderAreaLabel } from "../utils/order-area.ts";
import type { AddressSnapshot } from "../db/schema/orders.ts";

export const logger = pino({
  level: "info",
});

let firebaseInitialized = false;

function getFirebaseMessaging(): Messaging | null {
  if (!env.FIREBASE_PROJECT_ID || !env.FIREBASE_CLIENT_EMAIL || !env.FIREBASE_PRIVATE_KEY) {
    return null;
  }
  if (!firebaseInitialized && getApps().length === 0) {
    initializeApp({
      credential: cert({
        projectId: env.FIREBASE_PROJECT_ID,
        clientEmail: env.FIREBASE_CLIENT_EMAIL,
        privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
      }),
    });
    firebaseInitialized = true;
  }
  return getMessaging();
}

export interface PushNotificationInput {
  userIds: number[];
  title: string;
  body: string;
  data?: Record<string, string>;
  highPrioritySound?: boolean;
}

/**
 * Sends FCM push notifications to all active devices of the given user IDs,
 * falling back cleanly to structured console logging when Firebase env keys are absent.
 */
export async function sendPushToUsers(input: PushNotificationInput): Promise<void> {
  if (input.userIds.length === 0) {
    return;
  }

  const tokens = await db
    .select({ id: deviceTokens.id, token: deviceTokens.token, userId: deviceTokens.userId })
    .from(deviceTokens)
    .where(and(inArray(deviceTokens.userId, input.userIds), eq(deviceTokens.isActive, true)));

  if (tokens.length === 0) {
    logger.info({ userIds: input.userIds, title: input.title }, "[FCM Adapter] No registered devices; logged alert");
    return;
  }

  const messaging = getFirebaseMessaging();
  if (!messaging) {
    logger.info(
      {
        userIds: input.userIds,
        tokenCount: tokens.length,
        title: input.title,
        body: input.body,
        data: input.data,
      },
      "[FCM Console Adapter] Push notification dispatched",
    );
    return;
  }

  const fcmTokens = tokens.map((t) => t.token);
  const response = await messaging.sendEachForMulticast({
    tokens: fcmTokens,
    notification: {
      title: input.title,
      body: input.body,
    },
    data: input.data,
    android: {
      priority: "high",
      notification: input.highPrioritySound
        ? { sound: "default", channelId: "otlob_in_urgent_alerts" }
        : undefined,
    },
  });

  // Deactivate invalid/expired FCM tokens returned by Firebase.
  const invalidIds: number[] = [];
  response.responses.forEach((res, idx) => {
    if (!res.success && res.error?.code === "messaging/registration-token-not-registered") {
      invalidIds.push(tokens[idx].id);
    }
  });
  if (invalidIds.length > 0) {
    await db
      .update(deviceTokens)
      .set({ isActive: false })
      .where(inArray(deviceTokens.id, invalidIds));
  }
}

export async function emitAndPushToUser(
  userId: number,
  event: string,
  payload: Record<string, unknown>,
  push?: { title: string; body: string; highPrioritySound?: boolean },
): Promise<void> {
  const io = getSocketIO();
  if (io) {
    io.to(`user:${userId}`).emit(event, payload);
  }
  if (push) {
    // A push is only seen once. The row keeps it in the person's list, so a notification that came
    // in while the phone was off is still there to read later.
    await db.insert(notifications).values({ userId, type: event, body: push.body });
    await sendPushToUsers({
      userIds: [userId],
      title: push.title,
      body: push.body,
      highPrioritySound: push.highPrioritySound,
      data: { event, payload: JSON.stringify(payload) },
    });
  }
}

export async function emitAndPushToStore(
  storeId: number,
  event: string,
  payload: Record<string, unknown>,
  push?: { title: string; body: string; highPrioritySound?: boolean; persist?: boolean },
): Promise<void> {
  const io = getSocketIO();
  if (io) {
    io.to(`store:${storeId}`).emit(event, payload);
  }
  if (push) {
    const staff = await db
      .select({ userId: storeUsers.userId })
      .from(storeUsers)
      .where(eq(storeUsers.storeId, storeId));
    const userIds = staff.map((s) => s.userId);
    if (push.persist && userIds.length > 0) {
      await db.insert(notifications).values(
        userIds.map((userId) => ({ userId, type: event, body: push.body })),
      );
    }
    await sendPushToUsers({
      userIds,
      title: push.title,
      body: push.body,
      highPrioritySound: push.highPrioritySound,
      data: { event, storeId: String(storeId), payload: JSON.stringify(payload) },
    });
  }
}

export async function emitAndPushToAdmins(
  event: string,
  payload: Record<string, unknown>,
  push?: { title: string; body: string },
): Promise<void> {
  const io = getSocketIO();
  if (io) {
    io.to("admin:alerts").emit(event, payload);
  }
  if (push) {
    const admins = await db
      .select({ id: users.id })
      .from(users)
      .where(inArray(users.role, [USER_ROLES.ADMIN, USER_ROLES.SHIPPING_COMPANY]));
    await sendPushToUsers({
      userIds: admins.map((a) => a.id),
      title: push.title,
      body: push.body,
      highPrioritySound: true,
      data: { event, payload: JSON.stringify(payload) },
    });
  }
}

/**
 * Announces a newly available order to every active shipping company.
 * Socket for dashboards that are open, FCM for the ones that are not. Call this wherever an
 * order reaches ready_for_driver so a new call site cannot forget the company side.
 */
export interface DriverAssignmentStopBrief {
  stopId: number;
  stopCode: string;
  storeName: string;
  storeAddress: string | null;
  storePhone: string;
  storePayPiasters: number;
}

export interface DriverAssignmentBrief {
  parentOrderId: number;
  orderNumber: string;
  areaName: string;
  storesCount: number;
  stops: DriverAssignmentStopBrief[];
  totalStorePayPiasters: number;
  totalCustomerDuePiasters: number;
}

/**
 * The driver's assignment brief: what he has to go and collect, from where, for how much. This is
 * the only thing that tells a driver he has work, since he no longer sees a pool of orders, so it
 * carries the stops themselves rather than an id he would have to come back for.
 */
export function buildDriverAssignmentAnnouncement(brief: DriverAssignmentBrief) {
  return {
    payload: brief,
    title: `${BRAND_NAME_AR} - طلب جديد`,
    body: `طلب ${brief.orderNumber} - ${brief.storesCount} محل - ${brief.totalStorePayPiasters / 100} ج.م للمحلات`,
  };
}

export async function loadDriverAssignmentBrief(
  parentOrderId: number,
): Promise<DriverAssignmentBrief | null> {
  const [order] = await db
    .select()
    .from(parentOrders)
    .where(eq(parentOrders.id, parentOrderId));
  if (!order) {
    return null;
  }

  const rows = await db
    .select({
      stopId: orderStops.id,
      stopCode: orderStops.stopCode,
      status: orderStops.status,
      storeName: stores.name,
      storeAddress: stores.addressText,
      storePhone: stores.phone,
      storePayPiasters: orderStops.driverPayStorePiasters,
    })
    .from(orderStops)
    .innerJoin(stores, eq(orderStops.storeId, stores.id))
    .where(eq(orderStops.parentOrderId, parentOrderId))
    .orderBy(orderStops.sequenceOrder);

  const stops = rows
    .filter((row) => !isStopDropped(row.status))
    .map(({ status: _status, ...stop }) => stop);

  return {
    parentOrderId: order.id,
    orderNumber: order.orderNumber,
    areaName: orderAreaLabel(order.addressSnapshot),
    storesCount: stops.length,
    stops,
    totalStorePayPiasters: order.totalDriverPayStoresPiasters,
    totalCustomerDuePiasters: order.totalCustomerDuePiasters,
  };
}

/** Tells one driver he has been given this order, with the full brief on his phone. */
export async function notifyDriverAssigned(parentOrderId: number, driverId: number): Promise<void> {
  const brief = await loadDriverAssignmentBrief(parentOrderId);
  if (!brief) {
    return;
  }
  const { payload, title, body } = buildDriverAssignmentAnnouncement(brief);
  await emitAndPushToUser(
    driverId,
    "driver:assigned_order",
    payload as unknown as Record<string, unknown>,
    {
    title,
    body,
    highPrioritySound: true,
  });
}

/**
 * Tells the shipping company that the driver it assigned has still not collected anything from the
 * stores. It names the driver and the order, and nothing else happens: no order state moves, no one
 * else is told, and the driver keeps the order. It is a nudge to the company that owns him.
 */
export async function notifyCompanyDriverNoPickup(input: {
  companyUserId: number;
  parentOrderId: number;
  orderNumber: string;
  driverId: number;
  driverName: string;
  assignedAt: Date;
  minutesWaited: number;
}): Promise<void> {
  await emitAndPushToUser(
    input.companyUserId,
    "company:driver_no_pickup",
    {
      parentOrderId: input.parentOrderId,
      orderNumber: input.orderNumber,
      driverId: input.driverId,
      driverName: input.driverName,
      assignedAt: input.assignedAt,
      minutesWaited: input.minutesWaited,
    },
    {
      title: `${BRAND_NAME_AR} - السائق لم يستلم بعد`,
      body: `السائق ${input.driverName} لم يستلم أي شيء من المحلات بعد (طلب ${input.orderNumber})`,
      highPrioritySound: true,
    },
  );
}

export async function notifyStoreNewStop(
  storeId: number,
  data: {
    parentOrderId: number;
    orderNumber: string;
    stopId: number;
    stopCode: string;
    slaDeadlineAt: Date;
  },
  title = `${BRAND_NAME_AR} - طلب جديد`,
): Promise<void> {
  await emitAndPushToStore(storeId, "store:new_stop", data, {
    title,
    body: `طلب جديد ${data.stopCode} بانتظار موافقتك خلال 5 دقائق`,
    highPrioritySound: true,
  });
}

/**
 * The pre-acceptance announcement for a shipping company: where the order goes, what it is worth
 * and how many stops it has. No order number, no store, no fee breakdown; the phone shows exactly
 * what the board shows, so a company cannot learn more from a push than from the app.
 */
export function buildAvailableOrderAnnouncement(order: {
  id: number;
  stopsCount: number;
  totalDriverPayStoresPiasters: number;
  addressSnapshot: AddressSnapshot | null;
}) {
  const areaName = orderAreaLabel(order.addressSnapshot);
  return {
    payload: {
      parentOrderId: order.id,
      areaName,
      // What the company actually hands the stores: the goods minus the app's commission, summed
      // over the order's stops. Not what the customer pays, which includes the delivery fee and any
      // debt collected at the door.
      storePayPiasters: order.totalDriverPayStoresPiasters,
      storesCount: order.stopsCount,
    },
    title: `${BRAND_NAME_AR} - طلب جديد متاح`,
    body: `طلب جديد في ${areaName} - ${order.stopsCount} محل - ${order.totalDriverPayStoresPiasters / 100} ج.م للمحلات`,
  };
}

export async function notifyOrderAvailableForDispatch(order: {
  id: number;
  orderNumber: string;
  stopsCount: number;
  totalDriverPayStoresPiasters: number;
  addressSnapshot: AddressSnapshot | null;
}): Promise<void> {
  // Before a company takes an order it is told only where the order goes, what it will pay the
  // stores and how many stops it has. Store names, addresses and phones stay hidden until it
  // assigns a driver.
  const { payload, title, body } = buildAvailableOrderAnnouncement(order);

  const io = getSocketIO();
  if (io) {
    io.to("shipping_companies").emit("company:order_available", payload);
  }

  const companies = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.role, USER_ROLES.SHIPPING_COMPANY), eq(users.isActive, true)));

  const companyIds = companies.map((c) => c.id);
  if (companyIds.length > 0) {
    await db.insert(notifications).values(
      companyIds.map((userId) => ({
        userId,
        type: "company:order_available",
        body,
      })),
    );
  }

  await sendPushToUsers({
    userIds: companyIds,
    title,
    body,
    highPrioritySound: true,
    data: { event: "company:order_available", payload: JSON.stringify(payload) },
  });
}

const COMPANY_ORDER_STATUS_MESSAGES: Partial<
  Record<ParentOrderStatus, { title: string; body: (orderNumber: string) => string }>
> = {
  [PARENT_ORDER_STATUSES.IN_PICKUP]: {
    title: `${BRAND_NAME_AR} - جاري الاستلام`,
    body: (n) => `بدأ السائق استلام الطلب ${n} من المحلات`,
  },
  [PARENT_ORDER_STATUSES.OUT_FOR_DELIVERY]: {
    title: `${BRAND_NAME_AR} - الطلب في الطريق`,
    body: (n) => `الطلب ${n} تم استلامه بالكامل وفي الطريق للعميل`,
  },
  [PARENT_ORDER_STATUSES.DELIVERED]: {
    title: `${BRAND_NAME_AR} - تم التسليم`,
    body: (n) => `تم تسليم الطلب ${n} بنجاح`,
  },
  [PARENT_ORDER_STATUSES.RETURNING]: {
    title: `${BRAND_NAME_AR} - مرتجع قادم`,
    body: (n) => `تعذر تسليم الطلب ${n} وجاري إرجاعه للمحلات`,
  },
  [PARENT_ORDER_STATUSES.RETURNED]: {
    title: `${BRAND_NAME_AR} - تم الإرجاع`,
    body: (n) => `تم إرجاع الطلب ${n} للمحلات بالكامل`,
  },
  [PARENT_ORDER_STATUSES.CANCELLED]: {
    title: `${BRAND_NAME_AR} - تم إلغاء الطلب`,
    body: (n) => `تم إلغاء الطلب ${n}`,
  },
};

export function buildShippingCompanyOrderStatusAnnouncement(input: {
  parentOrderId: number;
  orderNumber: string;
  status: ParentOrderStatus;
  previousStatus?: string | null;
}) {
  if (input.previousStatus && input.previousStatus === input.status) {
    return null;
  }
  const message = COMPANY_ORDER_STATUS_MESSAGES[input.status];
  if (!message) {
    return null;
  }
  return {
    payload: {
      parentOrderId: input.parentOrderId,
      orderNumber: input.orderNumber,
      status: input.status,
      previousStatus: input.previousStatus ?? null,
    },
    title: message.title,
    body: message.body(input.orderNumber),
    highPrioritySound:
      input.status === PARENT_ORDER_STATUSES.RETURNING ||
      input.status === PARENT_ORDER_STATUSES.CANCELLED,
  };
}

async function notifyOwningShippingCompany(input: {
  driverId: number | null;
  parentOrderId: number;
  orderNumber: string;
  status: ParentOrderStatus;
  previousStatus?: string | null;
}): Promise<void> {
  if (!input.driverId) {
    return;
  }
  const announcement = buildShippingCompanyOrderStatusAnnouncement({
    parentOrderId: input.parentOrderId,
    orderNumber: input.orderNumber,
    status: input.status,
    previousStatus: input.previousStatus,
  });
  if (!announcement) {
    return;
  }
  const [driver] = await db
    .select({ shippingCompanyId: users.shippingCompanyId })
    .from(users)
    .where(eq(users.id, input.driverId));
  if (!driver?.shippingCompanyId) {
    return;
  }
  await emitAndPushToUser(
    driver.shippingCompanyId,
    "company:order_status_changed",
    announcement.payload,
    {
      title: announcement.title,
      body: announcement.body,
      highPrioritySound: announcement.highPrioritySound,
    },
  );
}

export type OrderStatusChangedNotification =
  | {
      status: typeof PARENT_ORDER_STATUSES.READY_FOR_DRIVER;
      previousStatus?: string | null;
      order: {
        id: number;
        customerId: number;
        orderNumber: string;
        stopsCount: number;
        totalDriverPayStoresPiasters: number;
        addressSnapshot: AddressSnapshot | null;
      };
      notifyCustomer?: boolean;
    }
  | {
      status: typeof PARENT_ORDER_STATUSES.IN_PICKUP;
      previousStatus?: string | null;
      order: {
        id: number;
        orderNumber: string;
        driverId: number | null;
      };
      stopId: number;
    }
  | {
      status: typeof PARENT_ORDER_STATUSES.OUT_FOR_DELIVERY;
      previousStatus?: string | null;
      order: {
        id: number;
        customerId: number;
        orderNumber: string;
        driverId: number | null;
        totalCustomerDuePiasters?: number;
      };
      source: "verify_pickup" | "stop_updated";
      stopId: number;
      notifyCustomerEmergencyUpdate?: boolean;
    }
  | {
      status: typeof PARENT_ORDER_STATUSES.DELIVERED;
      previousStatus?: string | null;
      order: {
        id: number;
        customerId: number;
        orderNumber: string;
        driverId: number | null;
      };
    }
  | {
      status: typeof PARENT_ORDER_STATUSES.RETURNING;
      previousStatus?: string | null;
      order: {
        id: number;
        customerId: number;
        orderNumber: string;
        driverId: number | null;
      };
      customerAutoBanned: boolean;
      addedDebtPiasters: number;
      returnOtps: Array<{ storeId: number; stopId: number; stopCode: string }>;
    }
  | {
      status: typeof PARENT_ORDER_STATUSES.RETURNED;
      previousStatus?: string | null;
      order: {
        id: number;
        orderNumber: string;
        driverId: number | null;
      };
    }
  | {
      status: typeof PARENT_ORDER_STATUSES.CANCELLED;
      previousStatus?: string | null;
      order: {
        id: number;
        customerId: number;
        orderNumber: string;
        driverId: number | null;
        cancelReason: string | null;
      };
      notifyCustomer?: boolean;
      stopId?: number;
    };

/**
 * Unified dispatcher for parent order status transitions. Keeps existing customer, driver and store
 * notifications unchanged while centrally dispatching shipping company notifications (persisted
 * available-order notices at ready_for_driver and status updates for the owning company thereafter).
 */
export async function notifyOrderStatusChanged(
  input: OrderStatusChangedNotification,
): Promise<void> {
  switch (input.status) {
    case PARENT_ORDER_STATUSES.READY_FOR_DRIVER: {
      await notifyOrderAvailableForDispatch(input.order);
      if (input.notifyCustomer) {
        await emitAndPushToUser(
          input.order.customerId,
          "order:status_changed",
          { parentOrderId: input.order.id, status: input.status },
          {
            title: `${BRAND_NAME_AR} - تم تأكيد طلبك`,
            body: `تم تأكيد طلبك ${input.order.orderNumber} وجاري تجهيزه`,
          },
        );
      }
      return;
    }

    case PARENT_ORDER_STATUSES.IN_PICKUP: {
      if (input.order.driverId) {
        await emitAndPushToUser(input.order.driverId, "order:stop_picked_up", {
          parentOrderId: input.order.id,
          stopId: input.stopId,
          allPickedUp: false,
        });
      }
      await notifyOwningShippingCompany({
        driverId: input.order.driverId,
        parentOrderId: input.order.id,
        orderNumber: input.order.orderNumber,
        status: input.status,
        previousStatus: input.previousStatus,
      });
      return;
    }

    case PARENT_ORDER_STATUSES.OUT_FOR_DELIVERY: {
      if (input.source === "verify_pickup") {
        await emitAndPushToUser(
          input.order.customerId,
          "order:out_for_delivery",
          { parentOrderId: input.order.id, orderNumber: input.order.orderNumber },
          {
            title: `${BRAND_NAME_AR} - الدليفري في طريقه إليك`,
            body: `الدليفري في طريقه إليك بالطلب ${input.order.orderNumber}`,
          },
        );
        if (input.order.driverId) {
          await emitAndPushToUser(input.order.driverId, "order:stop_picked_up", {
            parentOrderId: input.order.id,
            stopId: input.stopId,
            allPickedUp: true,
          });
        }
      } else {
        if (input.notifyCustomerEmergencyUpdate && input.order.totalCustomerDuePiasters !== undefined) {
          await emitAndPushToUser(
            input.order.customerId,
            "order:updated",
            { parentOrderId: input.order.id, status: input.status },
            {
              title: `${BRAND_NAME_AR} - تحديث على طلبك`,
              body: `حدث إلغاء طارئ في أحد المحلات؛ تم تحديث الفاتورة إلى ${input.order.totalCustomerDuePiasters / 100} ج.`,
            },
          );
        }
        if (input.order.driverId) {
          await emitAndPushToUser(input.order.driverId, "order:updated", {
            parentOrderId: input.order.id,
            stopId: input.stopId,
            status: input.status,
          });
        }
      }
      await notifyOwningShippingCompany({
        driverId: input.order.driverId,
        parentOrderId: input.order.id,
        orderNumber: input.order.orderNumber,
        status: input.status,
        previousStatus: input.previousStatus,
      });
      return;
    }

    case PARENT_ORDER_STATUSES.DELIVERED: {
      await emitAndPushToUser(
        input.order.customerId,
        "order:delivered",
        { parentOrderId: input.order.id, orderNumber: input.order.orderNumber },
        {
          title: `${BRAND_NAME_AR} - تم التسليم`,
          body: `تم تسليم طلبك ${input.order.orderNumber} بنجاح`,
        },
      );
      await notifyOwningShippingCompany({
        driverId: input.order.driverId,
        parentOrderId: input.order.id,
        orderNumber: input.order.orderNumber,
        status: input.status,
        previousStatus: input.previousStatus,
      });
      return;
    }

    case PARENT_ORDER_STATUSES.RETURNING: {
      if (!input.customerAutoBanned) {
        await emitAndPushToUser(
          input.order.customerId,
          "order:delivery_failed",
          { parentOrderId: input.order.id, addedDebtPiasters: input.addedDebtPiasters },
          {
            title: `${BRAND_NAME_AR} - تعذر تسليم الطلب`,
            body:
              input.addedDebtPiasters > 0
                ? `تم إرجاع الطلب وتسجيل رسوم التوصيل (${input.addedDebtPiasters / 100} ج) كمديونية; تكرار الرفض يؤدي لحظر الحساب.`
                : "تم إرجاع الطلب للمحلات.",
          },
        );
      }
      for (const r of input.returnOtps) {
        await emitAndPushToStore(
          r.storeId,
          "store:return_incoming",
          { parentOrderId: input.order.id, stopId: r.stopId, stopCode: r.stopCode },
          {
            title: `${BRAND_NAME_AR} - مرتجع قادم للمحل`,
            body: `المندوب في طريقه لإرجاع الطلب ${r.stopCode}، برجاء تجهيز كود الإرجاع.`,
          },
        );
      }
      await notifyOwningShippingCompany({
        driverId: input.order.driverId,
        parentOrderId: input.order.id,
        orderNumber: input.order.orderNumber,
        status: input.status,
        previousStatus: input.previousStatus,
      });
      return;
    }

    case PARENT_ORDER_STATUSES.RETURNED: {
      await notifyOwningShippingCompany({
        driverId: input.order.driverId,
        parentOrderId: input.order.id,
        orderNumber: input.order.orderNumber,
        status: input.status,
        previousStatus: input.previousStatus,
      });
      return;
    }

    case PARENT_ORDER_STATUSES.CANCELLED: {
      if (input.notifyCustomer !== false) {
        await notifyCustomerOrderCancelled({
          customerId: input.order.customerId,
          parentOrderId: input.order.id,
          orderNumber: input.order.orderNumber,
          status: input.status,
          cancelReason: input.order.cancelReason,
        });
      }
      if (input.order.driverId && input.stopId !== undefined) {
        await emitAndPushToUser(input.order.driverId, "order:updated", {
          parentOrderId: input.order.id,
          stopId: input.stopId,
          status: input.status,
        });
      }
      await notifyOwningShippingCompany({
        driverId: input.order.driverId,
        parentOrderId: input.order.id,
        orderNumber: input.order.orderNumber,
        status: input.status,
        previousStatus: input.previousStatus,
      });
      return;
    }
  }
}

/** Tells the customer the automatic outcome for one item the store could not supply. */
export async function notifyCustomerItemDecisionResolved(input: {
  customerId: number;
  parentOrderId: number;
  orderNumber: string;
  itemName: string;
  outcome: "substituted" | "refunded";
  chargedUnitPricePiasters: number;
  quantity: number;
}): Promise<void> {
  const total = (input.chargedUnitPricePiasters * input.quantity) / 100;
  await emitAndPushToUser(
    input.customerId,
    "order:item_decision_resolved",
    {
      parentOrderId: input.parentOrderId,
      orderNumber: input.orderNumber,
      itemName: input.itemName,
      outcome: input.outcome,
      chargedUnitPricePiasters: input.chargedUnitPricePiasters,
      quantity: input.quantity,
    },
    {
      title: `${BRAND_NAME_AR} - تحديث على طلبك`,
      body:
        input.outcome === "substituted"
          ? `تم استبدال ${input.itemName} في طلبك ${input.orderNumber} بقيمة ${total} ج.م`
          : `تم استرداد قيمة ${input.itemName} من طلبك ${input.orderNumber}`,
    },
  );
}

/** The store changed. No question, no buttons: the same items from another store at the same bill. */
export async function notifyCustomerStoreChanged(input: {
  customerId: number;
  parentOrderId: number;
  orderNumber: string;
  oldStoreName: string;
  newStoreName: string;
}): Promise<void> {
  await emitAndPushToUser(
    input.customerId,
    "order:store_changed",
    {
      parentOrderId: input.parentOrderId,
      orderNumber: input.orderNumber,
      oldStoreName: input.oldStoreName,
      newStoreName: input.newStoreName,
    },
    {
      title: `${BRAND_NAME_AR} - تم تغيير المحل`,
      body: `تم استبدال محل ${input.oldStoreName} بمحل ${input.newStoreName} لنفس الأصناف وبنفس القيمة في طلبك ${input.orderNumber}.`,
    },
  );
}

/** One store's part came off the order and its value came off the bill. Still no question. */
export async function notifyCustomerStoreRemoved(input: {
  customerId: number;
  parentOrderId: number;
  orderNumber: string;
  storeName: string;
  totalCustomerDuePiasters: number;
}): Promise<void> {
  await emitAndPushToUser(
    input.customerId,
    "order:store_removed",
    {
      parentOrderId: input.parentOrderId,
      orderNumber: input.orderNumber,
      storeName: input.storeName,
      totalCustomerDuePiasters: input.totalCustomerDuePiasters,
    },
    {
      title: `${BRAND_NAME_AR} - تحديث على طلبك`,
      body: `لم نتمكن من توفير أصناف محل ${input.storeName}؛ تم استبعادها من طلبك واسترداد قيمتها. إجمالي طلبك الآن ${input.totalCustomerDuePiasters / 100} ج.م.`,
    },
  );
}

const CANCEL_REASON_LABELS: Record<string, string> = {
  "Cancelled by customer": "تم الإلغاء بناءً على طلبك",
  "Customer cancelled the last store on the order": "تم إلغاء آخر متجر في الطلب بناءً على طلبك",
  "No store could supply the order": "لم يتمكن أي متجر من توفير أصناف الطلب",
  "Store rejected the order": "تعذر قبول الطلب من المتجر",
  "Emergency store cancellation": "إلغاء طارئ من المتجر",
  "Every item was unavailable after acceptance": "عدم توفر جميع الأصناف في المتجر",
  "Store could not supply half of the stop or more": "تعذر على المتجر توفير نصف أصناف الطلب أو أكثر",
  [DELIVERY_FAILURE_REASONS.CUSTOMER_REFUSED]: "رفض العميل استلام الطلب",
  [DELIVERY_FAILURE_REASONS.CUSTOMER_NO_ANSWER]: "تعذر الوصول إلى العميل",
  [DELIVERY_FAILURE_REASONS.DRIVER_ISSUE]: "مشكلة أثناء التوصيل",
  [DELIVERY_FAILURE_REASONS.STORE_ISSUE]: "مشكلة في الطلب من المتجر",
  [DELIVERY_FAILURE_REASONS.OTHER]: "سبب آخر",
};

/**
 * Formats known internal cancellation reason keys into user-facing text while preserving
 * any custom reason written by the customer or store as-is.
 */
export function formatCancelReason(reason: string | null | undefined): string {
  const trimmed = reason?.trim();
  if (!trimmed) {
    return "لم يتم تحديد سبب";
  }
  const exact = CANCEL_REASON_LABELS[trimmed];
  if (exact) {
    return exact;
  }
  if (/^No answer within \d+ minutes$/i.test(trimmed)) {
    return "انتهت مهلة رد المتجر دون تأكيد";
  }
  return trimmed;
}

export interface CustomerOrderCancelledNotice {
  customerId: number;
  parentOrderId: number;
  orderNumber: string;
  status: string;
  cancelReason: string | null;
}

/**
 * Builds the socket/FCM payload and notification text for a cancelled order.
 */
export function buildCustomerOrderCancelledAnnouncement(input: CustomerOrderCancelledNotice) {
  const reason = formatCancelReason(input.cancelReason);
  return {
    payload: {
      parentOrderId: input.parentOrderId,
      orderNumber: input.orderNumber,
      status: input.status,
      displayStatus: "cancelled",
      reason,
    },
    title: `${BRAND_NAME_AR} - تم إلغاء الطلب`,
    body: `تم إلغاء طلبك ${input.orderNumber} (الحالة: ملغي). السبب: ${reason}`,
  };
}

/**
 * Sends an instant cancellation notification (Socket.io + high-priority FCM push + persisted
 * notifications row) to the customer with the order's status and reason.
 */
export async function notifyCustomerOrderCancelled(
  input: CustomerOrderCancelledNotice,
): Promise<void> {
  const { payload, title, body } = buildCustomerOrderCancelledAnnouncement(input);
  await emitAndPushToUser(input.customerId, "order:cancelled", payload, {
    title,
    body,
    highPrioritySound: true,
  });
}

export interface StopRejectionAnnouncement {
  order: {
    id: number;
    customerId: number;
    orderNumber: string;
    stopsCount: number;
    totalDriverPayStoresPiasters: number;
    totalCustomerDuePiasters: number;
    addressSnapshot: AddressSnapshot | null;
    cancelReason: string | null;
  };
  newStatus: string;
  oldStoreName: string;
  replacement: {
    newStopId: number;
    storeId: number;
    storeName: string;
    stopCode: string;
    slaDeadlineAt: Date;
  } | null;
  orderCancelled: boolean;
}

/**
 * Tells everyone who needs to know that a stop left the order: the store that took it over, and the
 * customer, who is told what changed and is never asked about it.
 */
export async function announceStopRejection(rejection: StopRejectionAnnouncement): Promise<void> {
  if (rejection.replacement) {
    await notifyStoreNewStop(
      rejection.replacement.storeId,
      {
        parentOrderId: rejection.order.id,
        orderNumber: rejection.order.orderNumber,
        stopId: rejection.replacement.newStopId,
        stopCode: rejection.replacement.stopCode,
        slaDeadlineAt: rejection.replacement.slaDeadlineAt,
      },
      `${BRAND_NAME_AR} - طلب بديل جديد`,
    );
    await notifyCustomerStoreChanged({
      customerId: rejection.order.customerId,
      parentOrderId: rejection.order.id,
      orderNumber: rejection.order.orderNumber,
      oldStoreName: rejection.oldStoreName,
      newStoreName: rejection.replacement.storeName,
    });
  } else if (rejection.orderCancelled) {
    await notifyCustomerOrderCancelled({
      customerId: rejection.order.customerId,
      parentOrderId: rejection.order.id,
      orderNumber: rejection.order.orderNumber,
      status: rejection.newStatus,
      cancelReason: rejection.order.cancelReason,
    });
  } else {
    await notifyCustomerStoreRemoved({
      customerId: rejection.order.customerId,
      parentOrderId: rejection.order.id,
      orderNumber: rejection.order.orderNumber,
      storeName: rejection.oldStoreName,
      totalCustomerDuePiasters: rejection.order.totalCustomerDuePiasters,
    });
  }

  if (rejection.newStatus === PARENT_ORDER_STATUSES.READY_FOR_DRIVER) {
    await notifyOrderStatusChanged({
      status: PARENT_ORDER_STATUSES.READY_FOR_DRIVER,
      order: rejection.order,
      notifyCustomer: true,
    });
  }
}

export interface MasterProductDraftNotice {
  masterProductId: number;
  name: string;
  barcode: string | null;
  storeId: number;
  storeName: string;
}

/**
 * A scan by any store can put a new entry into the catalogue queue. Without this the draft exists
 * and nobody knows, which is how the queue fills up with entries no store can ever link to.
 */
export async function notifyAdminsMasterProductDraft(
  input: MasterProductDraftNotice,
): Promise<void> {
  await emitAndPushToAdmins(
    "admin:master_product_draft",
    {
      masterProductId: input.masterProductId,
      name: input.name,
      barcode: input.barcode,
      storeId: input.storeId,
      storeName: input.storeName,
    },
    {
      title: `${BRAND_NAME_AR} - مسودة جديدة في الكتالوج`,
      body: `${input.storeName} أرسل مسودة: ${input.name}${
        input.barcode ? ` (${input.barcode})` : ""
      }`,
    },
  );
}

const MASTER_FIELD_LABELS: Record<string, string> = {
  name: "الاسم",
  brand: "الماركة",
  description: "الوصف",
  unitType: "الوحدة",
  imageUrl: "الصورة",
  barcode: "الباركود",
  categoryId: "التصنيف",
};

function masterFieldLabels(fields: string[]): string {
  return fields.map((field) => MASTER_FIELD_LABELS[field] ?? field).join("، ");
}

export interface MasterProductApprovedNotice {
  masterProductId: number;
  name: string;
  storeId: number;
  changes: Array<{ field: string; from: string | null; to: string | null }>;
}

/**
 * The submitter is told what the admin changed, together with the approval, so a store that scanned
 * one thing does not silently end up with another on its shelf.
 */
export async function notifyStoreMasterProductApproved(
  input: MasterProductApprovedNotice,
): Promise<void> {
  const changedFields = input.changes.map((change) => change.field);
  const body =
    changedFields.length === 0
      ? `تم اعتماد صنفك ${input.name} في الكتالوج.`
      : `تم اعتماد صنفك ${input.name} في الكتالوج بعد تعديل: ${masterFieldLabels(changedFields)}.`;

  await emitAndPushToStore(
    input.storeId,
    "store:master_product_approved",
    {
      masterProductId: input.masterProductId,
      name: input.name,
      changes: input.changes,
    },
    { title: `${BRAND_NAME_AR} - تم اعتماد صنفك`, body },
  );
}

export interface MasterProductRejectedNotice {
  masterProductId: number;
  name: string;
  storeId: number;
  reason: string;
}

/**
 * A rejected draft used to vanish without a word. The store scanned the product and is waiting on
 * it, so the reason the admin gave travels with the rejection.
 */
export async function notifyStoreMasterProductRejected(
  input: MasterProductRejectedNotice,
): Promise<void> {
  await emitAndPushToStore(
    input.storeId,
    "store:master_product_rejected",
    {
      masterProductId: input.masterProductId,
      name: input.name,
      reason: input.reason,
    },
    {
      title: `${BRAND_NAME_AR} - لم يتم اعتماد صنفك`,
      body: `لم يتم اعتماد مسودة ${input.name}. السبب: ${input.reason}`,
    },
  );
}

export interface StoreJoinRequestNotice {
  requestId: number;
  storeName: string;
  ownerPhone: string;
  categoryId: number;
}

/**
 * Alerts admins whenever a new store submits a public join request so it does not sit unnoticed.
 */
export async function notifyAdminsStoreJoinRequest(
  input: StoreJoinRequestNotice,
): Promise<void> {
  await emitAndPushToAdmins(
    "admin:store_join_request",
    {
      requestId: input.requestId,
      storeName: input.storeName,
      ownerPhone: input.ownerPhone,
      categoryId: input.categoryId,
    },
    {
      title: `${BRAND_NAME_AR} - طلب انضمام متجر جديد`,
      body: `طلب انضمام متجر جديد: ${input.storeName} (${input.ownerPhone})`,
    },
  );
}
