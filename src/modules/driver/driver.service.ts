import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import {
  ADMIN_ALERT_EMAIL_EVENTS,
  DELIVERY_FAILURE_REASONS,
  LEDGER_ENTRY_TYPES,
  OTP_TYPES,
  PARENT_ORDER_STATUSES,
  STOP_STATUSES,
  USER_ROLES,
} from "../../config/constants.ts";
import { db } from "../../db/index.ts";
import {
  driverProfiles,
  financialLedger,
  orderOtps,
  orderStatusHistory,
  orderStops,
  parentOrders,
  stores,
  users,
} from "../../db/schema/index.ts";
import { disconnectUserSockets } from "../../realtime/socket.ts";
import { revokeActiveRefreshTokens } from "../auth/auth.service.ts";
import { getPlatformSettingsRow } from "../../services/cart-pricing.service.ts";
import { sendAdminAlertEmail } from "../../services/email.service.ts";
import { haversineDistanceMeters } from "../../services/geo.service.ts";
import {
  emitAndPushToAdmins,
  emitAndPushToStore,
  notifyOrderStatusChanged,
} from "../../services/notification.service.ts";
import { generateNumericOtp, hashOtp } from "../../services/otp.service.ts";
import { getOrderDeliveryFeeTotal } from "../../services/pricing.service.ts";
import { decryptStopOtp, encryptStopOtp } from "../../services/token.service.ts";
import { MESSAGES } from "../../locales/ar.ts";
import { badRequest, notFound } from "../../utils/errors.ts";
import { ageFromBirthDate } from "../../utils/validation.ts";

export async function getDriverProfile(driverId: number) {
  const [row] = await db
    .select({
      id: users.id,
      name: users.name,
      phone: users.phone,
      hasDefaultPassword: users.hasDefaultPassword,
      vehicleType: driverProfiles.vehicleType,
      isAvailable: driverProfiles.isAvailable,
      photoUrl: driverProfiles.photoUrl,
      birthDate: driverProfiles.birthDate,
      currentLat: driverProfiles.currentLat,
      currentLng: driverProfiles.currentLng,
      lastLocationAt: driverProfiles.lastLocationAt,
    })
    .from(users)
    .leftJoin(driverProfiles, eq(driverProfiles.userId, users.id))
    .where(eq(users.id, driverId));

  if (!row) {
    throw notFound(MESSAGES.driver.profileNotFound);
  }

  return { ...row, age: row.birthDate ? ageFromBirthDate(row.birthDate) : null };
}

export async function updateDriverProfile(
  driverId: number,
  input: { name?: string; birthDate?: string | null },
) {
  await db.transaction(async (tx) => {
    if (input.name !== undefined) {
      await tx
        .update(users)
        .set({ name: input.name, updatedAt: new Date() })
        .where(eq(users.id, driverId));
    }

    if (input.birthDate !== undefined) {
      await tx
        .update(driverProfiles)
        .set({ birthDate: input.birthDate })
        .where(eq(driverProfiles.userId, driverId));
    }
  });

  return getDriverProfile(driverId);
}

export async function arriveAtStop(driverId: number, stopId: number, lat: number, lng: number) {
  const result = await db.transaction(async (tx) => {
    const settings = await getPlatformSettingsRow(tx);
    const [stop] = await tx.select().from(orderStops).where(eq(orderStops.id, stopId)).for("update");
    if (!stop) throw notFound(MESSAGES.common.stopNotFound);

    const [parent] = await tx.select().from(parentOrders).where(eq(parentOrders.id, stop.parentOrderId));
    if (!parent || parent.driverId !== driverId) {
      throw notFound(MESSAGES.driver.assignedStopNotFound);
    }
    if (stop.status !== STOP_STATUSES.ACCEPTED && stop.status !== STOP_STATUSES.DRIVER_ARRIVED) {
      throw badRequest(MESSAGES.driver.stopNotReadyForArrival, "INVALID_STOP_STATE");
    }

    const [store] = await tx.select().from(stores).where(eq(stores.id, stop.storeId));
    const distanceMeters = haversineDistanceMeters(lat, lng, store.lat, store.lng);
    if (distanceMeters > settings.geofenceHardMeters) {
      throw badRequest(
        MESSAGES.driver.outOfGeofence(distanceMeters, settings.geofenceHardMeters),
        "OUT_OF_GEOFENCE_HARD",
      );
    }

    const isOutOfGeofence = distanceMeters > settings.geofenceSoftMeters;
    const now = new Date();

    await tx
      .update(driverProfiles)
      .set({ currentLat: lat, currentLng: lng, lastLocationAt: now })
      .where(eq(driverProfiles.userId, driverId));

    await tx
      .update(orderStops)
      .set({
        status: STOP_STATUSES.DRIVER_ARRIVED,
        driverArrivedAt: stop.driverArrivedAt ?? now,
        isOutOfGeofence: stop.isOutOfGeofence || isOutOfGeofence,
        arrivalDistanceMeters: distanceMeters,
        updatedAt: now,
      })
      .where(eq(orderStops.id, stopId));

    const [existingOtp] = await tx
      .select()
      .from(orderOtps)
      .where(
        and(
          eq(orderOtps.orderStopId, stopId),
          eq(orderOtps.driverId, driverId),
          eq(orderOtps.otpType, OTP_TYPES.PICKUP),
          isNull(orderOtps.verifiedAt),
          isNull(orderOtps.revokedAt),
        ),
      )
      .orderBy(desc(orderOtps.id))
      .limit(1);

    let plainCode: string;
    if (existingOtp && existingOtp.expiresAt.getTime() > now.getTime()) {
      plainCode = decryptStopOtp(existingOtp.codeEncrypted);
    } else {
      plainCode = generateNumericOtp(4);
      await tx.insert(orderOtps).values({
        orderStopId: stopId,
        driverId,
        otpType: OTP_TYPES.PICKUP,
        codeHash: hashOtp(plainCode, `${stopId}:${OTP_TYPES.PICKUP}`),
        codeEncrypted: encryptStopOtp(plainCode),
        expiresAt: new Date(now.getTime() + 2 * 60 * 60 * 1000),
      });
    }

    return {
      stopId,
      stopCode: stop.stopCode,
      storeName: store.name,
      driverPayStorePiasters: stop.driverPayStorePiasters,
      pickupCode: plainCode,
      distanceMeters,
      isOutOfGeofence,
      parentOrderId: parent.id,
      storeId: store.id,
      orderNumber: parent.orderNumber,
      wasAlreadyOutOfGeofence: stop.isOutOfGeofence,
    };
  });

  const { orderNumber, wasAlreadyOutOfGeofence, ...publicResult } = result;

  if (publicResult.isOutOfGeofence) {
    await emitAndPushToAdmins(
      "admin:geofence_soft_warning",
      {
        parentOrderId: publicResult.parentOrderId,
        stopId: publicResult.stopId,
        driverId,
        distanceMeters: publicResult.distanceMeters,
      },
      {
        title: MESSAGES.notifications.adminGeofenceWarningTitle,
        body: MESSAGES.notifications.adminGeofenceWarningBody(
          publicResult.stopCode,
          publicResult.distanceMeters,
        ),
      },
    );
    if (!wasAlreadyOutOfGeofence) {
      void sendAdminAlertEmail({
        event: ADMIN_ALERT_EMAIL_EVENTS.GEOFENCE_SOFT_WARNING,
        parentOrderId: publicResult.parentOrderId,
        orderNumber,
        stopId: publicResult.stopId,
        stopCode: publicResult.stopCode,
        storeName: publicResult.storeName,
        driverId,
        distanceMeters: publicResult.distanceMeters,
        arrivalType: "pickup",
      });
    }
  }

  await emitAndPushToStore(publicResult.storeId, "store:driver_arrived", {
    stopId: publicResult.stopId,
    stopCode: publicResult.stopCode,
  });

  return publicResult;
}

export async function arriveAtReturnStop(driverId: number, stopId: number, lat: number, lng: number) {
  const result = await db.transaction(async (tx) => {
    const settings = await getPlatformSettingsRow(tx);
    const [stop] = await tx.select().from(orderStops).where(eq(orderStops.id, stopId)).for("update");
    if (!stop) throw notFound(MESSAGES.common.stopNotFound);

    const [parent] = await tx.select().from(parentOrders).where(eq(parentOrders.id, stop.parentOrderId));
    if (!parent || parent.driverId !== driverId) {
      throw notFound(MESSAGES.driver.assignedStopNotFound);
    }
    if (stop.status !== STOP_STATUSES.RETURNING) {
      throw badRequest(MESSAGES.driver.stopNotReadyForReturnArrival, "INVALID_STOP_STATE");
    }

    const [store] = await tx.select().from(stores).where(eq(stores.id, stop.storeId));
    const distanceMeters = haversineDistanceMeters(lat, lng, store.lat, store.lng);
    if (distanceMeters > settings.geofenceHardMeters) {
      throw badRequest(
        MESSAGES.driver.outOfGeofence(distanceMeters, settings.geofenceHardMeters),
        "OUT_OF_GEOFENCE_HARD",
      );
    }

    const isOutOfGeofence = distanceMeters > settings.geofenceSoftMeters;
    const now = new Date();

    await tx
      .update(driverProfiles)
      .set({ currentLat: lat, currentLng: lng, lastLocationAt: now })
      .where(eq(driverProfiles.userId, driverId));

    const [existingOtp] = await tx
      .select()
      .from(orderOtps)
      .where(
        and(
          eq(orderOtps.orderStopId, stopId),
          eq(orderOtps.driverId, driverId),
          eq(orderOtps.otpType, OTP_TYPES.RETURN),
          isNull(orderOtps.verifiedAt),
          isNull(orderOtps.revokedAt),
        ),
      )
      .orderBy(desc(orderOtps.id))
      .limit(1);

    let plainCode: string;
    if (existingOtp && existingOtp.expiresAt.getTime() > now.getTime()) {
      plainCode = decryptStopOtp(existingOtp.codeEncrypted);
    } else {
      plainCode = generateNumericOtp(4);
      await tx.insert(orderOtps).values({
        orderStopId: stopId,
        driverId,
        otpType: OTP_TYPES.RETURN,
        codeHash: hashOtp(plainCode, `${stopId}:${OTP_TYPES.RETURN}`),
        codeEncrypted: encryptStopOtp(plainCode),
        expiresAt: new Date(now.getTime() + 6 * 60 * 60 * 1000),
      });
    }

    return {
      stopId,
      stopCode: stop.stopCode,
      storeName: store.name,
      driverPayStorePiasters: stop.driverPayStorePiasters,
      returnCode: plainCode,
      distanceMeters,
      isOutOfGeofence,
      parentOrderId: parent.id,
      storeId: store.id,
      orderNumber: parent.orderNumber,
    };
  });

  const { orderNumber, ...publicResult } = result;

  if (publicResult.isOutOfGeofence) {
    await emitAndPushToAdmins(
      "admin:geofence_soft_warning",
      {
        parentOrderId: publicResult.parentOrderId,
        stopId: publicResult.stopId,
        driverId,
        distanceMeters: publicResult.distanceMeters,
      },
      {
        title: MESSAGES.notifications.adminGeofenceWarningTitle,
        body: MESSAGES.notifications.adminGeofenceWarningBody(
          publicResult.stopCode,
          publicResult.distanceMeters,
        ),
      },
    );
    void sendAdminAlertEmail({
      event: ADMIN_ALERT_EMAIL_EVENTS.GEOFENCE_SOFT_WARNING,
      parentOrderId: publicResult.parentOrderId,
      orderNumber,
      stopId: publicResult.stopId,
      stopCode: publicResult.stopCode,
      storeName: publicResult.storeName,
      driverId,
      distanceMeters: publicResult.distanceMeters,
      arrivalType: "return",
    });
  }

  await emitAndPushToStore(publicResult.storeId, "store:driver_arrived", {
    stopId: publicResult.stopId,
    stopCode: publicResult.stopCode,
    purpose: "return",
  });

  return publicResult;
}

export async function completeOrderDelivery(driverId: number, parentOrderId: number) {
  const deliveredOrder = await db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(parentOrders)
      .where(and(eq(parentOrders.id, parentOrderId), eq(parentOrders.driverId, driverId)))
      .for("update");
    if (!order) throw notFound(MESSAGES.driver.assignedOrderNotFound);
    if (order.status !== PARENT_ORDER_STATUSES.OUT_FOR_DELIVERY) {
      throw badRequest(MESSAGES.driver.orderNotOutForDeliveryYet, "INVALID_ORDER_STATE");
    }

    const [customer] = await tx.select().from(users).where(eq(users.id, order.customerId)).for("update");
    const now = new Date();
    const [updated] = await tx
      .update(parentOrders)
      .set({ status: PARENT_ORDER_STATUSES.DELIVERED, deliveredAt: now, updatedAt: now })
      .where(eq(parentOrders.id, parentOrderId))
      .returning();

    const deliveryFeeTotal = getOrderDeliveryFeeTotal(order);
    const [driverRow] = await tx
      .select({ shippingCompanyId: users.shippingCompanyId })
      .from(users)
      .where(eq(users.id, driverId));
    const shippingCompanyId = driverRow?.shippingCompanyId ?? null;
    const ledgerEntries: Array<typeof financialLedger.$inferInsert> = [
      {
        parentOrderId,
        driverId,
        customerId: order.customerId,
        accountScope: "driver",
        entryType: LEDGER_ENTRY_TYPES.CUSTOMER_COLLECT_CASH,
        amountPiasters: order.totalCustomerDuePiasters,
        note: `Driver collected cash for ${order.orderNumber}`,
      },
      {
        parentOrderId,
        driverId,
        shippingCompanyId,
        accountScope: "platform",
        entryType: LEDGER_ENTRY_TYPES.COMMISSION_ACCRUED,
        amountPiasters: order.totalPlatformCommissionPiasters,
        note: `Platform commission for ${order.orderNumber}`,
      },
      {
        parentOrderId,
        driverId,
        shippingCompanyId,
        accountScope: "shipping",
        entryType: LEDGER_ENTRY_TYPES.DELIVERY_FEE_ACCRUED,
        amountPiasters: deliveryFeeTotal,
        note: `Shipping company delivery fee for ${order.orderNumber}`,
      },
    ];

    if (order.appliedDebtPiasters > 0 && customer) {
      const settledDebt = Math.min(order.appliedDebtPiasters, customer.unpaidDebtPiasters);
      if (settledDebt > 0) {
        await tx
          .update(users)
          .set({ unpaidDebtPiasters: customer.unpaidDebtPiasters - settledDebt, updatedAt: now })
          .where(eq(users.id, customer.id));

        ledgerEntries.push({
          parentOrderId,
          driverId,
          customerId: customer.id,
          // Attributed like the commission: the cash the driver collected sits with his company, so
          // the company is the one that hands this over in its claim.
          shippingCompanyId,
          accountScope: "shipping",
          entryType: LEDGER_ENTRY_TYPES.CUSTOMER_DEBT_SETTLED,
          amountPiasters: settledDebt,
          note: `Settled prior delivery debt on ${order.orderNumber}`,
        });
      }
    }

    await tx.insert(financialLedger).values(ledgerEntries);
    await tx.insert(orderStatusHistory).values({
      parentOrderId,
      actorUserId: driverId,
      actorRole: USER_ROLES.DRIVER,
      fromStatus: order.status,
      toStatus: PARENT_ORDER_STATUSES.DELIVERED,
      note: "Delivered and cash collected",
    });

    return updated;
  });

  await notifyOrderStatusChanged({
    status: PARENT_ORDER_STATUSES.DELIVERED,
    previousStatus: PARENT_ORDER_STATUSES.OUT_FOR_DELIVERY,
    order: deliveredOrder,
  });

  return deliveredOrder;
}

export async function failOrderDelivery(
  driverId: number,
  parentOrderId: number,
  input: { reason: string; deliveryFeePaidByCustomer: boolean; note?: string },
) {
  const result = await db.transaction(async (tx) => {
    const settings = await getPlatformSettingsRow(tx);
    const [order] = await tx
      .select()
      .from(parentOrders)
      .where(and(eq(parentOrders.id, parentOrderId), eq(parentOrders.driverId, driverId)))
      .for("update");
    if (!order) throw notFound(MESSAGES.driver.assignedOrderNotFound);
    if (order.status !== PARENT_ORDER_STATUSES.OUT_FOR_DELIVERY) {
      throw badRequest(MESSAGES.driver.orderNotOutForDelivery, "INVALID_ORDER_STATE");
    }

    const now = new Date();
    const [updatedOrder] = await tx
      .update(parentOrders)
      .set({ status: PARENT_ORDER_STATUSES.RETURNING, updatedAt: now })
      .where(eq(parentOrders.id, parentOrderId))
      .returning();

    const pickedUpStops = await tx
      .select()
      .from(orderStops)
      .where(and(eq(orderStops.parentOrderId, parentOrderId), eq(orderStops.status, STOP_STATUSES.PICKED_UP)));

    const returningStops: Array<{ stopId: number; storeId: number; stopCode: string }> = [];
    for (const stop of pickedUpStops) {
      await tx
        .update(orderStops)
        .set({
          status: STOP_STATUSES.RETURNING,
          cancelReason: input.reason,
          updatedAt: now,
        })
        .where(eq(orderStops.id, stop.id));

      returningStops.push({ stopId: stop.id, storeId: stop.storeId, stopCode: stop.stopCode });
    }

    const [driverRow] = await tx
      .select({ shippingCompanyId: users.shippingCompanyId })
      .from(users)
      .where(eq(users.id, driverId));
    const shippingCompanyId = driverRow?.shippingCompanyId ?? null;

    let customerAutoBanned = false;
    let addedDebtPiasters = 0;
    const isCustomerFault =
      input.reason === DELIVERY_FAILURE_REASONS.CUSTOMER_REFUSED ||
      input.reason === DELIVERY_FAILURE_REASONS.CUSTOMER_NO_ANSWER;

    if (isCustomerFault) {
      const [customer] = await tx.select().from(users).where(eq(users.id, order.customerId)).for("update");
      if (customer) {
        const deliveryFee = getOrderDeliveryFeeTotal(order);
        const nextFailedCount = customer.failedCodCount + 1;
        customerAutoBanned = nextFailedCount >= settings.autoBanFailedCodThreshold;

        if (!input.deliveryFeePaidByCustomer && deliveryFee > 0) {
          addedDebtPiasters = deliveryFee;
          await tx.insert(financialLedger).values({
            parentOrderId,
            driverId,
            customerId: customer.id,
            accountScope: "shipping",
            entryType: LEDGER_ENTRY_TYPES.CUSTOMER_DEBT_ADDED,
            amountPiasters: deliveryFee,
            note: `Unpaid return delivery fee on ${order.orderNumber}`,
          });
        } else if (input.deliveryFeePaidByCustomer && deliveryFee > 0) {
          await tx.insert(financialLedger).values({
            parentOrderId,
            driverId,
            customerId: customer.id,
            shippingCompanyId,
            accountScope: "shipping",
            entryType: LEDGER_ENTRY_TYPES.DELIVERY_FEE_ACCRUED,
            amountPiasters: deliveryFee,
            note: `Customer paid delivery fee on failed order ${order.orderNumber}`,
          });
        }

        await tx
          .update(users)
          .set({
            failedCodCount: nextFailedCount,
            unpaidDebtPiasters: customer.unpaidDebtPiasters + addedDebtPiasters,
            isBanned: customer.isBanned || customerAutoBanned,
            isCodBlocked: customer.isCodBlocked || customerAutoBanned,
            banReason: customerAutoBanned ? "Auto-banned after repeated failed COD deliveries" : customer.banReason,
            bannedAt: customerAutoBanned ? now : customer.bannedAt,
            tokenVersion: customerAutoBanned ? customer.tokenVersion + 1 : customer.tokenVersion,
            updatedAt: now,
          })
          .where(eq(users.id, customer.id));

        if (customerAutoBanned) {
          await revokeActiveRefreshTokens(tx, customer.id, now);
        }
      }
    }

    await tx.insert(orderStatusHistory).values({
      parentOrderId,
      actorUserId: driverId,
      actorRole: USER_ROLES.DRIVER,
      fromStatus: order.status,
      toStatus: PARENT_ORDER_STATUSES.RETURNING,
      note: input.note ?? input.reason,
    });

    return { updatedOrder, returningStops, customerAutoBanned, addedDebtPiasters };
  });

  if (result.customerAutoBanned) {
    disconnectUserSockets(result.updatedOrder.customerId);
  }

  await notifyOrderStatusChanged({
    status: PARENT_ORDER_STATUSES.RETURNING,
    previousStatus: PARENT_ORDER_STATUSES.OUT_FOR_DELIVERY,
    order: result.updatedOrder,
    customerAutoBanned: result.customerAutoBanned,
    addedDebtPiasters: result.addedDebtPiasters,
    returningStops: result.returningStops,
  });

  void sendAdminAlertEmail({
    event: ADMIN_ALERT_EMAIL_EVENTS.DELIVERY_FAILED,
    parentOrderId: result.updatedOrder.id,
    orderNumber: result.updatedOrder.orderNumber,
    driverId,
    reason: input.reason,
    note: input.note,
    deliveryFeePaidByCustomer: input.deliveryFeePaidByCustomer,
    customerAutoBanned: result.customerAutoBanned,
    addedDebtPiasters: result.addedDebtPiasters,
    returningStopsCount: result.returningStops.length,
  });

  return {
    order: result.updatedOrder,
    returningStops: result.returningStops,
    customerAutoBanned: result.customerAutoBanned,
    addedDebtPiasters: result.addedDebtPiasters,
  };
}
