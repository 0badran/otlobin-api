import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { orderItems, orderStops, parentOrders } from "../src/db/schema/index.ts";
import {
  stripItemCommission,
  stripStopCommission,
  toStoreParentOrderSummary,
} from "../src/modules/store/store-stops.routes.ts";

describe("store parent order privacy projection", () => {
  it("strips all customer payment totals, multi-store info, commission, and customer PII", () => {
    const now = new Date("2026-12-26T20:00:00.000Z");
    const fullOrder: typeof parentOrders.$inferSelect = {
      id: 42,
      orderNumber: "EZ-20261226-1234",
      customerId: 99,
      driverId: 17,
      driverAssignedAt: now,
      driverNoPickupNotifiedAt: null,
      deliveryZoneId: 1,
      deliveryAreaId: 2,
      addressSnapshot: {
        areaId: 2,
        areaName: "نبروه",
        zoneId: 1,
        zoneName: "مركز نبروه",
        label: "المنزل",
        street: "شارع الجمهورية",
        building: "12",
        floor: "3",
        apartment: "7",
        landmark: "بجوار المسجد",
        phone: "01012345678",
        secondaryPhone: "01287654321",
        lat: 31.119,
        lng: 31.298,
      },
      status: "ready_for_driver",
      substitutionPreference: "refund",
      stopsCount: 3,
      originalSubtotalPiasters: 30000,
      subtotalPiasters: 28000,
      baseDeliveryFeePiasters: 1500,
      extraStopsFeePiasters: 1000,
      appliedDebtPiasters: 500,
      totalCustomerDuePiasters: 31000,
      totalDriverPayStoresPiasters: 25200,
      totalPlatformCommissionPiasters: 2800,
      selfCancelLockedAt: now,
      estimatedDeliveryAt: now,
      deliveredAt: null,
      customerConfirmedAt: null,
      collectionConfirmedAt: null,
      collectionConfirmedBy: null,
      cancelledAt: null,
      cancelReason: null,
      idempotencyKey: "idem-key-12345",
      idempotencyPayload: {
        addressId: 5,
        substitutionPreference: "refund",
        items: [{ variantId: 10, quantity: 2, notes: null }],
      },
      createdAt: now,
      updatedAt: now,
    };

    const summary = toStoreParentOrderSummary(fullOrder);

    assert.deepEqual(Object.keys(summary).sort(), [
      "cancelReason",
      "cancelledAt",
      "createdAt",
      "deliveredAt",
      "driverId",
      "estimatedDeliveryAt",
      "id",
      "orderNumber",
      "selfCancelLockedAt",
      "status",
      "substitutionPreference",
      "updatedAt",
    ]);

    const forbiddenKeys = [
      "totalCustomerDuePiasters",
      "totalDriverPayStoresPiasters",
      "totalPlatformCommissionPiasters",
      "originalSubtotalPiasters",
      "subtotalPiasters",
      "baseDeliveryFeePiasters",
      "extraStopsFeePiasters",
      "appliedDebtPiasters",
      "stopsCount",
      "customerId",
      "deliveryZoneId",
      "deliveryAreaId",
      "addressSnapshot",
      "idempotencyKey",
      "idempotencyPayload",
      "collectionConfirmedAt",
      "collectionConfirmedBy",
      "customerConfirmedAt",
      "driverAssignedAt",
      "driverNoPickupNotifiedAt",
    ];
    for (const key of forbiddenKeys) {
      assert.equal(key in summary, false, `Forbidden key leaked to store: ${key}`);
    }
  });

  it("strips commissionPiasters, sequenceOrder, and replacementAttempt from store stops", () => {
    const now = new Date("2026-12-26T20:00:00.000Z");
    const fullStop: typeof orderStops.$inferSelect = {
      id: 88,
      parentOrderId: 42,
      storeId: 5,
      stopCode: "EZ-482910-2",
      sequenceOrder: 2,
      status: "awaiting_store",
      customerResolutionPending: false,
      originalSubtotalPiasters: 9000,
      subtotalPiasters: 9000,
      commissionPiasters: 900,
      driverPayStorePiasters: 8100,
      storeViewedAt: null,
      reminder1mSentAt: null,
      reminder3mSentAt: null,
      adminSlaNotifiedAt: null,
      slaDeadlineAt: now,
      respondedAt: null,
      driverArrivedAt: null,
      isOutOfGeofence: false,
      arrivalDistanceMeters: null,
      pickedUpAt: null,
      returnedAt: null,
      cancelReason: null,
      cancelReasonCode: null,
      replacementAttempt: 1,
      replacedFromStoreName: "سوبر ماركت البركة",
      createdAt: now,
      updatedAt: now,
    };

    const safeStop = stripStopCommission(fullStop);

    assert.equal("commissionPiasters" in safeStop, false);
    assert.equal("sequenceOrder" in safeStop, false);
    assert.equal("replacementAttempt" in safeStop, false);
    assert.equal("replacedFromStoreName" in safeStop, false);
    assert.equal("adminSlaNotifiedAt" in safeStop, false);
    assert.equal(safeStop.subtotalPiasters, 9000);
    assert.equal(safeStop.driverPayStorePiasters, 8100);
    assert.equal(safeStop.storeId, 5);
  });

  it("strips commission fields and notes from store order items", () => {
    const fullItem: typeof orderItems.$inferSelect = {
      id: 101,
      orderStopId: 88,
      productId: 10,
      variantId: 20,
      masterProductIdSnapshot: null,
      barcodeSnapshot: "6221000000001",
      productNameSnapshot: "لبن جهينة كامل الدسم 1 لتر",
      variantLabelSnapshot: "عبوة 1 لتر",
      unitTypeSnapshot: "pack",
      quantity: 2,
      notes: "ملاحظة للسائق فقط",
      unitPricePiasters: 4500,
      finalUnitPricePiasters: 4500,
      totalPricePiasters: 9000,
      commissionRateBpsSnapshot: 1000,
      commissionPiasters: 900,
      isRemovedByStore: false,
      isSubstituted: false,
    };

    const safeItem = stripItemCommission(fullItem);

    assert.equal("commissionPiasters" in safeItem, false);
    assert.equal("commissionRateBpsSnapshot" in safeItem, false);
    assert.equal("notes" in safeItem, false);
    assert.equal(safeItem.quantity, 2);
    assert.equal(safeItem.totalPricePiasters, 9000);
  });
});
