import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PARENT_ORDER_STATUSES, STOP_STATUSES, USER_ROLES } from "../src/config/constants.ts";
import {
  buildShippingCompanyTimeline,
  type ShippingCompanyTimelineSourceRow,
} from "../src/modules/shipping-company/shipping-company.service.ts";
import {
  buildAvailableOrderAnnouncement,
  buildShippingCompanyOrderStatusAnnouncement,
} from "../src/services/notification.service.ts";

describe("buildShippingCompanyTimeline", () => {
  it("starts at ready_for_driver, excludes awaiting_stores and stop statuses, and masks fromStatus", () => {
    const t0 = new Date("2026-12-28T10:00:00.000Z");
    const t1 = new Date("2026-12-28T10:01:00.000Z");
    const t2 = new Date("2026-12-28T10:03:00.000Z");
    const t3 = new Date("2026-12-28T10:05:00.000Z");
    const t4 = new Date("2026-12-28T10:12:00.000Z");
    const t5 = new Date("2026-12-28T10:15:00.000Z");
    const t6 = new Date("2026-12-28T10:20:00.000Z");
    const t7 = new Date("2026-12-28T10:35:00.000Z");

    const rows: ShippingCompanyTimelineSourceRow[] = [
      {
        fromStatus: null,
        toStatus: PARENT_ORDER_STATUSES.AWAITING_STORES,
        actorRole: USER_ROLES.CUSTOMER,
        note: "Order created",
        createdAt: t0,
      },
      {
        fromStatus: STOP_STATUSES.AWAITING_STORE,
        toStatus: STOP_STATUSES.ACCEPTED,
        actorRole: USER_ROLES.STORE_USER,
        note: "Accepted in full",
        createdAt: t1,
      },
      {
        fromStatus: PARENT_ORDER_STATUSES.AWAITING_STORES,
        toStatus: PARENT_ORDER_STATUSES.READY_FOR_DRIVER,
        actorRole: USER_ROLES.STORE_USER,
        note: null,
        createdAt: t2,
      },
      {
        fromStatus: PARENT_ORDER_STATUSES.READY_FOR_DRIVER,
        toStatus: PARENT_ORDER_STATUSES.DRIVER_ASSIGNED,
        actorRole: USER_ROLES.SHIPPING_COMPANY,
        note: "Assigned to driver أحمد",
        createdAt: t3,
      },
      {
        fromStatus: PARENT_ORDER_STATUSES.DRIVER_ASSIGNED,
        toStatus: PARENT_ORDER_STATUSES.IN_PICKUP,
        actorRole: USER_ROLES.STORE_USER,
        note: "Stop picked up",
        createdAt: t4,
      },
      {
        fromStatus: PARENT_ORDER_STATUSES.IN_PICKUP,
        toStatus: PARENT_ORDER_STATUSES.IN_PICKUP,
        actorRole: USER_ROLES.STORE_USER,
        note: "Stop picked up",
        createdAt: t5,
      },
      {
        fromStatus: PARENT_ORDER_STATUSES.IN_PICKUP,
        toStatus: PARENT_ORDER_STATUSES.OUT_FOR_DELIVERY,
        actorRole: USER_ROLES.STORE_USER,
        note: "All stops picked up; out for delivery",
        createdAt: t6,
      },
      {
        fromStatus: PARENT_ORDER_STATUSES.OUT_FOR_DELIVERY,
        toStatus: PARENT_ORDER_STATUSES.DELIVERED,
        actorRole: USER_ROLES.DRIVER,
        note: "Delivered and cash collected",
        createdAt: t7,
      },
    ];

    const timeline = buildShippingCompanyTimeline(rows);

    assert.deepEqual(
      timeline.map((e) => ({ status: e.status, fromStatus: e.fromStatus, note: e.note })),
      [
        { status: "ready_for_driver", fromStatus: null, note: null },
        {
          status: "driver_assigned",
          fromStatus: "ready_for_driver",
          note: "Assigned to driver أحمد",
        },
        { status: "in_pickup", fromStatus: "driver_assigned", note: "Stop picked up" },
        {
          status: "out_for_delivery",
          fromStatus: "in_pickup",
          note: "All stops picked up; out for delivery",
        },
        {
          status: "delivered",
          fromStatus: "out_for_delivery",
          note: "Delivered and cash collected",
        },
      ],
    );
  });

  it("keeps shipping company reassignment entries while dropping consecutive normal duplicates", () => {
    const t0 = new Date("2026-12-28T10:00:00.000Z");
    const t1 = new Date("2026-12-28T10:02:00.000Z");
    const t2 = new Date("2026-12-28T10:05:00.000Z");
    const t3 = new Date("2026-12-28T10:15:00.000Z");

    const timeline = buildShippingCompanyTimeline([
      {
        fromStatus: PARENT_ORDER_STATUSES.AWAITING_STORES,
        toStatus: PARENT_ORDER_STATUSES.READY_FOR_DRIVER,
        actorRole: USER_ROLES.STORE_USER,
        note: null,
        createdAt: t0,
      },
      {
        fromStatus: PARENT_ORDER_STATUSES.READY_FOR_DRIVER,
        toStatus: PARENT_ORDER_STATUSES.DRIVER_ASSIGNED,
        actorRole: USER_ROLES.SHIPPING_COMPANY,
        note: "Assigned to driver أحمد",
        createdAt: t1,
      },
      {
        fromStatus: PARENT_ORDER_STATUSES.DRIVER_ASSIGNED,
        toStatus: PARENT_ORDER_STATUSES.DRIVER_ASSIGNED,
        actorRole: USER_ROLES.SHIPPING_COMPANY,
        note: "Reassigned from driver 11 to محمد",
        createdAt: t2,
      },
      {
        fromStatus: PARENT_ORDER_STATUSES.DRIVER_ASSIGNED,
        toStatus: PARENT_ORDER_STATUSES.IN_PICKUP,
        actorRole: USER_ROLES.STORE_USER,
        note: "Stop picked up",
        createdAt: t3,
      },
    ]);

    assert.equal(timeline.length, 4);
    assert.equal(timeline[2]?.status, "driver_assigned");
    assert.equal(timeline[2]?.fromStatus, "driver_assigned");
    assert.equal(timeline[2]?.note, "Reassigned from driver 11 to محمد");
  });

  it("includes returning, returned and cancelled transitions", () => {
    const now = new Date("2026-12-28T11:00:00.000Z");
    const returnTimeline = buildShippingCompanyTimeline([
      {
        fromStatus: PARENT_ORDER_STATUSES.OUT_FOR_DELIVERY,
        toStatus: PARENT_ORDER_STATUSES.RETURNING,
        actorRole: USER_ROLES.DRIVER,
        note: "customer_refused",
        createdAt: now,
      },
      {
        fromStatus: PARENT_ORDER_STATUSES.RETURNING,
        toStatus: PARENT_ORDER_STATUSES.RETURNED,
        actorRole: USER_ROLES.STORE_USER,
        note: "All returning stops verified and returned",
        createdAt: now,
      },
    ]);

    assert.deepEqual(
      returnTimeline.map((e) => e.status),
      ["returning", "returned"],
    );

    const cancelTimeline = buildShippingCompanyTimeline([
      {
        fromStatus: PARENT_ORDER_STATUSES.READY_FOR_DRIVER,
        toStatus: PARENT_ORDER_STATUSES.CANCELLED,
        actorRole: USER_ROLES.STORE_USER,
        note: "No store could supply the order",
        createdAt: now,
      },
    ]);

    assert.deepEqual(
      cancelTimeline.map((e) => ({ status: e.status, fromStatus: e.fromStatus })),
      [{ status: "cancelled", fromStatus: "ready_for_driver" }],
    );
  });
});

describe("buildAvailableOrderAnnouncement", () => {
  it("keeps pre-assignment privacy by omitting orderNumber and store/customer details", () => {
    const announcement = buildAvailableOrderAnnouncement({
      id: 42,
      stopsCount: 2,
      totalDriverPayStoresPiasters: 16200,
      addressSnapshot: {
        areaId: 1,
        areaName: "نبروه",
        zoneId: 1,
        zoneName: "مركز نبروه",
        label: "المنزل",
        street: "شارع الثورة",
        phone: "01000000000",
        lat: 31.0942,
        lng: 31.3041,
      },
    });

    assert.deepEqual(Object.keys(announcement.payload).sort(), [
      "areaName",
      "parentOrderId",
      "storePayPiasters",
      "storesCount",
    ]);
    assert.equal(announcement.payload.parentOrderId, 42);
    assert.equal(announcement.payload.areaName, "نبروه");
    assert.equal(announcement.payload.storePayPiasters, 16200);
    assert.equal(announcement.payload.storesCount, 2);
  });
});

describe("buildShippingCompanyOrderStatusAnnouncement", () => {
  it("builds notifications for post-assignment transitions and flags urgent statuses", () => {
    const returning = buildShippingCompanyOrderStatusAnnouncement({
      parentOrderId: 42,
      orderNumber: "EZ-482910",
      status: PARENT_ORDER_STATUSES.RETURNING,
      previousStatus: PARENT_ORDER_STATUSES.OUT_FOR_DELIVERY,
    });
    assert.ok(returning);
    assert.equal(returning.highPrioritySound, true);
    assert.equal(returning.payload.status, "returning");
    assert.equal(returning.payload.previousStatus, "out_for_delivery");

    const delivered = buildShippingCompanyOrderStatusAnnouncement({
      parentOrderId: 42,
      orderNumber: "EZ-482910",
      status: PARENT_ORDER_STATUSES.DELIVERED,
      previousStatus: PARENT_ORDER_STATUSES.OUT_FOR_DELIVERY,
    });
    assert.ok(delivered);
    assert.equal(delivered.highPrioritySound, false);
  });

  it("skips duplicate transitions and pre-pickup/self-triggered statuses", () => {
    assert.equal(
      buildShippingCompanyOrderStatusAnnouncement({
        parentOrderId: 42,
        orderNumber: "EZ-482910",
        status: PARENT_ORDER_STATUSES.IN_PICKUP,
        previousStatus: PARENT_ORDER_STATUSES.IN_PICKUP,
      }),
      null,
    );
    assert.equal(
      buildShippingCompanyOrderStatusAnnouncement({
        parentOrderId: 42,
        orderNumber: "EZ-482910",
        status: PARENT_ORDER_STATUSES.DRIVER_ASSIGNED,
        previousStatus: PARENT_ORDER_STATUSES.READY_FOR_DRIVER,
      }),
      null,
    );
    assert.equal(
      buildShippingCompanyOrderStatusAnnouncement({
        parentOrderId: 42,
        orderNumber: "EZ-482910",
        status: PARENT_ORDER_STATUSES.AWAITING_STORES,
        previousStatus: null,
      }),
      null,
    );
  });
});
