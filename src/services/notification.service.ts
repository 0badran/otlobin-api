import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getMessaging, type Messaging } from "firebase-admin/messaging";
import { and, eq, inArray } from "drizzle-orm";
import { env } from "../config/env.ts";
import {
  ADMIN_ALERT_EMAIL_EVENTS,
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
import { MESSAGES } from "../locales/ar.ts";
import { getSocketIO } from "../realtime/socket.ts";
import { sendAdminAlertEmail } from "./email.service.ts";
import { isStopDropped } from "./order-lifecycle.service.ts";
import { logger } from "../utils/logger.ts";
import { orderAreaLabel } from "../utils/order-area.ts";
import type { AddressSnapshot } from "../db/schema/orders.ts";

export { logger };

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
  addressSnapshot: AddressSnapshot | null;
  customer: {
    name: string;
    phone: string | null;
    secondaryPhone: string | null;
  } | null;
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
    title: MESSAGES.notifications.driverAssignedTitle,
    body: MESSAGES.notifications.driverAssignedBody(
      brief.orderNumber,
      brief.storesCount,
      brief.totalStorePayPiasters / 100,
    ),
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

  const [customer] = await db
    .select({ name: users.name, phone: users.phone })
    .from(users)
    .where(eq(users.id, order.customerId));

  return {
    parentOrderId: order.id,
    orderNumber: order.orderNumber,
    areaName: orderAreaLabel(order.addressSnapshot),
    addressSnapshot: order.addressSnapshot,
    customer: customer
      ? {
          name: customer.name,
          phone: order.addressSnapshot?.phone ?? customer.phone,
          secondaryPhone: order.addressSnapshot?.secondaryPhone ?? null,
        }
      : null,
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
      title: MESSAGES.notifications.companyDriverNoPickupTitle,
      body: MESSAGES.notifications.companyDriverNoPickupBody(input.driverName, input.orderNumber),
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
  title: string = MESSAGES.notifications.storeNewStopTitle,
): Promise<void> {
  await emitAndPushToStore(storeId, "store:new_stop", data, {
    title,
    body: MESSAGES.notifications.storeNewStopBody(data.stopCode),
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
    title: MESSAGES.notifications.availableOrderTitle,
    body: MESSAGES.notifications.availableOrderBody(
      areaName,
      order.stopsCount,
      order.totalDriverPayStoresPiasters / 100,
    ),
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
    title: MESSAGES.notifications.companyOrderStatus.inPickupTitle,
    body: MESSAGES.notifications.companyOrderStatus.inPickupBody,
  },
  [PARENT_ORDER_STATUSES.OUT_FOR_DELIVERY]: {
    title: MESSAGES.notifications.companyOrderStatus.outForDeliveryTitle,
    body: MESSAGES.notifications.companyOrderStatus.outForDeliveryBody,
  },
  [PARENT_ORDER_STATUSES.DELIVERED]: {
    title: MESSAGES.notifications.companyOrderStatus.deliveredTitle,
    body: MESSAGES.notifications.companyOrderStatus.deliveredBody,
  },
  [PARENT_ORDER_STATUSES.RETURNING]: {
    title: MESSAGES.notifications.companyOrderStatus.returningTitle,
    body: MESSAGES.notifications.companyOrderStatus.returningBody,
  },
  [PARENT_ORDER_STATUSES.RETURNED]: {
    title: MESSAGES.notifications.companyOrderStatus.returnedTitle,
    body: MESSAGES.notifications.companyOrderStatus.returnedBody,
  },
  [PARENT_ORDER_STATUSES.CANCELLED]: {
    title: MESSAGES.notifications.companyOrderStatus.cancelledTitle,
    body: MESSAGES.notifications.companyOrderStatus.cancelledBody,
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
      returningStops: Array<{ storeId: number; stopId: number; stopCode: string }>;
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
            title: MESSAGES.notifications.customerOrderConfirmedTitle,
            body: MESSAGES.notifications.customerOrderConfirmedBody(input.order.orderNumber),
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
            title: MESSAGES.notifications.customerOutForDeliveryTitle,
            body: MESSAGES.notifications.customerOutForDeliveryBody(input.order.orderNumber),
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
              title: MESSAGES.notifications.customerOrderUpdatedTitle,
              body: MESSAGES.notifications.customerEmergencyCancelUpdateBody(
                input.order.totalCustomerDuePiasters / 100,
              ),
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
          title: MESSAGES.notifications.customerOrderDeliveredTitle,
          body: MESSAGES.notifications.customerOrderDeliveredBody(input.order.orderNumber),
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
            title: MESSAGES.notifications.customerDeliveryFailedTitle,
            body:
              input.addedDebtPiasters > 0
                ? MESSAGES.notifications.customerDeliveryFailedWithDebtBody(
                    input.addedDebtPiasters / 100,
                  )
                : MESSAGES.notifications.customerDeliveryFailedNoDebtBody,
          },
        );
      }
      for (const r of input.returningStops) {
        await emitAndPushToStore(
          r.storeId,
          "store:return_incoming",
          { parentOrderId: input.order.id, stopId: r.stopId, stopCode: r.stopCode },
          {
            title: MESSAGES.notifications.storeReturnIncomingTitle,
            body: MESSAGES.notifications.storeReturnIncomingBody(r.stopCode),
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
      title: MESSAGES.notifications.customerOrderUpdatedTitle,
      body:
        input.outcome === "substituted"
          ? MESSAGES.notifications.customerItemSubstitutedBody(
              input.itemName,
              input.orderNumber,
              total,
            )
          : MESSAGES.notifications.customerItemRefundedBody(input.itemName, input.orderNumber),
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
      title: MESSAGES.notifications.customerStoreChangedTitle,
      body: MESSAGES.notifications.customerStoreChangedBody(
        input.oldStoreName,
        input.newStoreName,
        input.orderNumber,
      ),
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
      title: MESSAGES.notifications.customerOrderUpdatedTitle,
      body: MESSAGES.notifications.customerStoreRemovedBody(
        input.storeName,
        input.totalCustomerDuePiasters / 100,
      ),
    },
  );
}

const CANCEL_REASON_LABELS: Record<string, string> = {
  "Cancelled by customer": MESSAGES.notifications.cancelReasons.byCustomer,
  "Customer cancelled the last store on the order":
    MESSAGES.notifications.cancelReasons.lastStoreByCustomer,
  "No store could supply the order": MESSAGES.notifications.cancelReasons.noStoreCouldSupply,
  "Store rejected the order": MESSAGES.store.defaultRejectReason,
  "Emergency store cancellation": MESSAGES.store.defaultEmergencyCancelReason,
  "Every item was unavailable after acceptance":
    MESSAGES.notifications.cancelReasons.everyItemUnavailable,
  "Store could not supply half of the stop or more": MESSAGES.store.halfItemsUnavailableReason,
  [DELIVERY_FAILURE_REASONS.CUSTOMER_REFUSED]: MESSAGES.notifications.cancelReasons.customerRefused,
  [DELIVERY_FAILURE_REASONS.CUSTOMER_NO_ANSWER]:
    MESSAGES.notifications.cancelReasons.customerNoAnswer,
  [DELIVERY_FAILURE_REASONS.DRIVER_ISSUE]: MESSAGES.notifications.cancelReasons.driverIssue,
  [DELIVERY_FAILURE_REASONS.STORE_ISSUE]: MESSAGES.notifications.cancelReasons.storeIssue,
  [DELIVERY_FAILURE_REASONS.OTHER]: MESSAGES.notifications.cancelReasons.other,
};

/**
 * Formats known internal cancellation reason keys into user-facing text while preserving
 * any custom reason written by the customer or store as-is.
 */
export function formatCancelReason(reason: string | null | undefined): string {
  const trimmed = reason?.trim();
  if (!trimmed) {
    return MESSAGES.notifications.cancelReasons.unspecified;
  }
  const exact = CANCEL_REASON_LABELS[trimmed];
  if (exact) {
    return exact;
  }
  if (/^No answer within \d+ minutes$/i.test(trimmed)) {
    return MESSAGES.notifications.cancelReasons.storeTimeout;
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
    title: MESSAGES.notifications.customerOrderCancelledTitle,
    body: MESSAGES.notifications.customerOrderCancelledBody(input.orderNumber, reason),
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
  customerStoreName?: string;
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
 * Announces a stop rejection or reassignment. When a replacement store is found, only that store
 * is notified here — the customer is notified about the store change only once a replacement store
 * actually accepts the stop. When no replacement is found, the customer is notified immediately
 * about the removal (naming the original store they ordered from) or order cancellation.
 */
export async function announceStopRejection(
  rejection: StopRejectionAnnouncement,
  options?: { triggeredByAdmin?: boolean },
): Promise<void> {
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
      MESSAGES.notifications.storeReplacementStopTitle,
    );
  } else if (rejection.orderCancelled) {
    await notifyCustomerOrderCancelled({
      customerId: rejection.order.customerId,
      parentOrderId: rejection.order.id,
      orderNumber: rejection.order.orderNumber,
      status: rejection.newStatus,
      cancelReason: rejection.order.cancelReason,
    });
    if (!options?.triggeredByAdmin) {
      void sendAdminAlertEmail({
        event: ADMIN_ALERT_EMAIL_EVENTS.ORDER_CANCELLED_NO_REPLACEMENT,
        parentOrderId: rejection.order.id,
        orderNumber: rejection.order.orderNumber,
        oldStoreName: rejection.oldStoreName,
        cancelReason: formatCancelReason(rejection.order.cancelReason),
      });
    }
  } else {
    await notifyCustomerStoreRemoved({
      customerId: rejection.order.customerId,
      parentOrderId: rejection.order.id,
      orderNumber: rejection.order.orderNumber,
      storeName: rejection.customerStoreName ?? rejection.oldStoreName,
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
      title: MESSAGES.notifications.adminMasterProductDraftTitle,
      body: MESSAGES.notifications.adminMasterProductDraftBody(
        input.storeName,
        input.name,
        input.barcode,
      ),
    },
  );
  void sendAdminAlertEmail({
    event: ADMIN_ALERT_EMAIL_EVENTS.MASTER_PRODUCT_DRAFT,
    ...input,
  });
}

const MASTER_FIELD_LABELS: Record<string, string> = MESSAGES.notifications.masterFieldLabels;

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
      ? MESSAGES.notifications.storeMasterProductApprovedBody(input.name)
      : MESSAGES.notifications.storeMasterProductApprovedWithChangesBody(
          input.name,
          masterFieldLabels(changedFields),
        );

  await emitAndPushToStore(
    input.storeId,
    "store:master_product_approved",
    {
      masterProductId: input.masterProductId,
      name: input.name,
      changes: input.changes,
    },
    { title: MESSAGES.notifications.storeMasterProductApprovedTitle, body },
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
      title: MESSAGES.notifications.storeMasterProductRejectedTitle,
      body: MESSAGES.notifications.storeMasterProductRejectedBody(input.name, input.reason),
    },
  );
}

export interface StoreJoinRequestNotice {
  requestId: number;
  storeName: string;
  ownerPhone: string;
  categoryId: number;
  phone?: string | null;
  email?: string | null;
  ownerName?: string | null;
  addressText?: string | null;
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
      title: MESSAGES.notifications.adminStoreJoinRequestTitle,
      body: MESSAGES.notifications.adminStoreJoinRequestBody(input.storeName, input.ownerPhone),
    },
  );
  void sendAdminAlertEmail({
    event: ADMIN_ALERT_EMAIL_EVENTS.STORE_JOIN_REQUEST,
    ...input,
  });
}

export interface AdminStoreNoResponseNotice {
  stopId: number;
  stopCode: string;
  parentOrderId: number;
  orderNumber: string;
  storeId: number;
  storeName: string;
  storePhone: string;
  slaDeadlineAt: Date;
  minutesWaited: number;
  replacementAttempt: number;
}

/**
 * Alerts active platform admins only (never shipping companies) when a store has not responded
 * within its SLA window. Persists a notification row for each admin and emits directly to each
 * admin's `user:<id>` socket room instead of `admin:alerts`.
 */
export async function notifyAdminsStoreNoResponse(
  input: AdminStoreNoResponseNotice,
): Promise<void> {
  const admins = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.role, USER_ROLES.ADMIN), eq(users.isActive, true)));
  const adminIds = admins.map((admin) => admin.id);
  if (adminIds.length > 0) {
    const payload = {
      stopId: input.stopId,
      stopCode: input.stopCode,
      parentOrderId: input.parentOrderId,
      orderNumber: input.orderNumber,
      storeId: input.storeId,
      storeName: input.storeName,
      storePhone: input.storePhone,
      slaDeadlineAt: input.slaDeadlineAt,
      minutesWaited: input.minutesWaited,
      replacementAttempt: input.replacementAttempt,
    };
    const title = MESSAGES.notifications.adminStoreNoResponseTitle;
    const body = MESSAGES.notifications.adminStoreNoResponseBody(
      input.storeName,
      input.stopCode,
      input.orderNumber,
      input.minutesWaited,
    );

    const io = getSocketIO();
    if (io) {
      for (const adminId of adminIds) {
        io.to(`user:${adminId}`).emit("admin:store_no_response", payload);
      }
    }

    await db.insert(notifications).values(
      adminIds.map((userId) => ({
        userId,
        type: "admin:store_no_response",
        body,
      })),
    );

    await sendPushToUsers({
      userIds: adminIds,
      title,
      body,
      highPrioritySound: true,
      data: { event: "admin:store_no_response", payload: JSON.stringify(payload) },
    });
  }

  await sendAdminAlertEmail({
    event: ADMIN_ALERT_EMAIL_EVENTS.STORE_NO_RESPONSE,
    ...input,
  });
}

export async function notifyStoreReassignedByAdmin(input: {
  storeId: number;
  stopId: number;
  stopCode: string;
  parentOrderId: number;
  orderNumber: string;
  reason: string;
  replaced: boolean;
}): Promise<void> {
  await emitAndPushToStore(
    input.storeId,
    "store:stop_reassigned",
    {
      stopId: input.stopId,
      stopCode: input.stopCode,
      parentOrderId: input.parentOrderId,
      orderNumber: input.orderNumber,
      reason: input.reason,
      replaced: input.replaced,
    },
    {
      title: input.replaced
        ? MESSAGES.notifications.storeReassignedByAdminTitle
        : MESSAGES.notifications.storeDroppedByAdminTitle,
      body: input.replaced
        ? MESSAGES.notifications.storeReassignedByAdminBody(input.stopCode)
        : MESSAGES.notifications.storeDroppedByAdminBody(input.stopCode),
      highPrioritySound: true,
      persist: true,
    },
  );
}
