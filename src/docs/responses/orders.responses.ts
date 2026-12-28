import { z } from "zod";
import { customerCartResponseSchema, SAMPLE_CART_BODY } from "./cart.responses.ts";
import { customerIssueSchema } from "./customer.responses.ts";
import {
  addressSnapshotSchema,
  customerDisplayStatusSchema,
  customerTimelineStatusSchema,
  isoDateTimeSchema,
  nullableIsoDateTimeSchema,
  stopStatusSchema,
  substitutionPreferenceSchema,
  unitTypeSchema,
} from "./shared.responses.ts";
import type { EndpointResponsesMap } from "./types.ts";

const customerOrderViewSchema = z
  .object({
    id: z.number().int(),
    orderNumber: z.string(),
    displayStatus: customerDisplayStatusSchema,
    substitutionPreference: substitutionPreferenceSchema,
    stopsCount: z.number().int(),
    originalSubtotalPiasters: z.number().int(),
    subtotalPiasters: z.number().int(),
    baseDeliveryFeePiasters: z.number().int(),
    extraStopsFeePiasters: z.number().int(),
    appliedDebtPiasters: z.number().int(),
    totalCustomerDuePiasters: z.number().int(),
    estimatedDeliveryAt: nullableIsoDateTimeSchema,
    deliveredAt: nullableIsoDateTimeSchema,
    customerConfirmedAt: nullableIsoDateTimeSchema,
    cancelledAt: nullableIsoDateTimeSchema,
    cancelReason: z.string().nullable(),
    deliveryZoneId: z.number().int(),
    deliveryAreaId: z.number().int(),
    addressSnapshot: addressSnapshotSchema,
    createdAt: isoDateTimeSchema,
    updatedAt: isoDateTimeSchema,
  })
  .strict();

const customerStopViewSchema = z
  .object({
    id: z.number().int(),
    parentOrderId: z.number().int(),
    storeId: z.number().int(),
    stopCode: z.string(),
    sequenceOrder: z.number().int(),
    status: stopStatusSchema,
    originalSubtotalPiasters: z.number().int(),
    subtotalPiasters: z.number().int(),
    cancelReason: z.string().nullable(),
    respondedAt: nullableIsoDateTimeSchema,
    driverArrivedAt: nullableIsoDateTimeSchema,
    pickedUpAt: nullableIsoDateTimeSchema,
    returnedAt: nullableIsoDateTimeSchema,
    createdAt: isoDateTimeSchema,
    updatedAt: isoDateTimeSchema,
  })
  .strict();

const customerItemViewSchema = z
  .object({
    id: z.number().int(),
    orderStopId: z.number().int(),
    productId: z.number().int().nullable(),
    variantId: z.number().int().nullable(),
    masterProductIdSnapshot: z.number().int().nullable(),
    barcodeSnapshot: z.string().nullable(),
    productNameSnapshot: z.string(),
    variantLabelSnapshot: z.string(),
    variantCount: z.number().int().nullable(),
    unitTypeSnapshot: unitTypeSchema,
    quantity: z.number().int(),
    notes: z.string().nullable(),
    unitPricePiasters: z.number().int(),
    finalUnitPricePiasters: z.number().int(),
    totalPricePiasters: z.number().int(),
    isRemovedByStore: z.boolean(),
    isSubstituted: z.boolean(),
  })
  .strict();

const checkoutResponseSchema = z
  .object({
    order: customerOrderViewSchema,
    stops: z.array(customerStopViewSchema),
    replayed: z.boolean(),
  })
  .strict();

const listCustomerOrdersResponseSchema = z
  .object({
    orders: z.array(
      customerOrderViewSchema.extend({
        storeNames: z.array(z.string()),
        itemsCount: z.number().int(),
      }),
    ),
    nextCursor: z.number().int().nullable(),
  })
  .strict();

const customerOrderDetailResponseSchema = z
  .object({
    order: customerOrderViewSchema.extend({
      canSelfCancel: z.boolean(),
    }),
    driver: z
      .object({
        name: z.string(),
        phone: z.string().nullable(),
      })
      .strict()
      .nullable(),
    stops: z.array(
      customerStopViewSchema.extend({
        storeName: z.string(),
        categoryId: z.number().int(),
        items: z.array(customerItemViewSchema),
      }),
    ),
  })
  .strict();

const orderTrackingResponseSchema = z
  .object({
    order: z
      .object({
        id: z.number().int(),
        orderNumber: z.string(),
        displayStatus: customerDisplayStatusSchema,
        estimatedDeliveryAt: nullableIsoDateTimeSchema,
        destination: z.object({ lat: z.number(), lng: z.number() }).strict(),
      })
      .strict(),
    timeline: z.array(
      z
        .object({
          displayStatus: customerTimelineStatusSchema,
          at: isoDateTimeSchema,
        })
        .strict(),
    ),
    driver: z
      .object({
        name: z.string(),
        phone: z.string().nullable(),
        lastPosition: z
          .object({
            lat: z.number(),
            lng: z.number(),
            updatedAt: nullableIsoDateTimeSchema,
          })
          .strict()
          .nullable(),
      })
      .strict()
      .nullable(),
    trackingMetrics: z
      .object({
        distanceMode: z.enum(["stores_range", "driver_to_customer"]).nullable(),
        distanceMeters: z.number().nullable(),
        distanceRangeMeters: z
          .object({ min: z.number(), max: z.number() })
          .strict()
          .nullable(),
        etaRangeMinutes: z
          .object({
            min: z.number().int(),
            max: z.number().int(),
            bufferMinutes: z.number().int(),
          })
          .strict()
          .nullable(),
      })
      .strict(),
  })
  .strict();

const reorderResponseSchema = customerCartResponseSchema
  .extend({
    added: z.array(
      z
        .object({
          variantId: z.number().int(),
          productId: z.number().int(),
          productName: z.string(),
          variantLabel: z.string(),
          storeId: z.number().int(),
          storeName: z.string(),
          quantity: z.number().int(),
        })
        .strict(),
    ),
    skipped: z.array(
      z
        .object({
          variantId: z.number().int().nullable(),
          productName: z.string(),
          variantLabel: z.string(),
          storeId: z.number().int(),
          storeName: z.string().nullable(),
          reason: z.string(),
          message: z.string(),
        })
        .strict(),
    ),
  })
  .strict();

const rateOrderResponseSchema = z
  .object({
    message: z.string(),
    updated: z.boolean(),
  })
  .strict();

const SAMPLE_CUSTOMER_ORDER = {
  id: 42,
  orderNumber: "OI-482910",
  displayStatus: "preparing_order",
  substitutionPreference: "refund",
  stopsCount: 1,
  originalSubtotalPiasters: 9000,
  subtotalPiasters: 9000,
  baseDeliveryFeePiasters: 1500,
  extraStopsFeePiasters: 0,
  appliedDebtPiasters: 0,
  totalCustomerDuePiasters: 10500,
  estimatedDeliveryAt: "2026-12-27T14:25:00.000Z",
  deliveredAt: null,
  customerConfirmedAt: null,
  cancelledAt: null,
  cancelReason: null,
  deliveryZoneId: 1,
  deliveryAreaId: 1,
  addressSnapshot: {
    areaId: 1,
    areaName: "مدينة نبروه",
    zoneId: 1,
    zoneName: "مدينة نبروه",
    areaMatchType: "direct",
    areaDistanceMeters: 12,
    label: "المنزل",
    street: "شارع الجمهورية",
    building: "12",
    floor: "3",
    apartment: "5",
    landmark: "بجوار المسجد الكبير",
    phone: "01012345678",
    secondaryPhone: null,
    lat: 31.095,
    lng: 31.3035,
  },
  createdAt: "2026-12-27T14:00:00.000Z",
  updatedAt: "2026-12-27T14:00:00.000Z",
};

const SAMPLE_CUSTOMER_STOP = {
  id: 88,
  parentOrderId: 42,
  storeId: 1,
  stopCode: "OI-482910-1",
  sequenceOrder: 1,
  status: "awaiting_store",
  originalSubtotalPiasters: 9000,
  subtotalPiasters: 9000,
  cancelReason: null,
  respondedAt: null,
  driverArrivedAt: null,
  pickedUpAt: null,
  returnedAt: null,
  createdAt: "2026-12-27T14:00:00.000Z",
  updatedAt: "2026-12-27T14:00:00.000Z",
};

const SAMPLE_CUSTOMER_ISSUE = {
  id: 4,
  orderId: 42,
  orderNumber: "OI-482910",
  orderStopId: 88,
  issueType: "missing_item",
  description: "عبوة اللبن غير موجودة في الشنطة",
  photoUrl: "/uploads/issues/issue-4.webp",
  status: "open",
  adminReply: null,
  repliedAt: null,
  createdAt: "2026-12-27T15:30:00.000Z",
  updatedAt: "2026-12-27T15:30:00.000Z",
};

export const ordersResponses: EndpointResponsesMap = {
  "POST /api/v1/orders/checkout": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: checkoutResponseSchema,
      body: {
        order: SAMPLE_CUSTOMER_ORDER,
        stops: [SAMPLE_CUSTOMER_STOP],
        replayed: false,
      },
    },
    {
      name: "200 OK (Idempotent Replay)",
      status: 200,
      statusText: "OK",
      schema: checkoutResponseSchema,
      description: "Returned when retrying with an idempotencyKey that already created an order.",
      body: {
        order: SAMPLE_CUSTOMER_ORDER,
        stops: [SAMPLE_CUSTOMER_STOP],
        replayed: true,
      },
    },
  ],
  "GET /api/v1/orders": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: listCustomerOrdersResponseSchema,
      body: {
        orders: [
          {
            ...SAMPLE_CUSTOMER_ORDER,
            storeNames: ["سوبر ماركت البركة"],
            itemsCount: 2,
          },
        ],
        nextCursor: null,
      },
    },
  ],
  "GET /api/v1/orders/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: customerOrderDetailResponseSchema,
      body: {
        order: {
          ...SAMPLE_CUSTOMER_ORDER,
          displayStatus: "out_for_delivery",
          canSelfCancel: false,
        },
        driver: {
          name: "محمود السيد",
          phone: "01098765432",
        },
        stops: [
          {
            ...SAMPLE_CUSTOMER_STOP,
            status: "picked_up",
            storeName: "سوبر ماركت البركة",
            categoryId: 1,
            items: [
              {
                id: 101,
                orderStopId: 88,
                productId: 10,
                variantId: 20,
                masterProductIdSnapshot: 5,
                barcodeSnapshot: "6221000000001",
                productNameSnapshot: "لبن جهينة كامل الدسم 1 لتر",
                variantLabelSnapshot: "عبوة 1 لتر",
                variantCount: 2,
                unitTypeSnapshot: "pack",
                quantity: 2,
                notes: null,
                unitPricePiasters: 5000,
                finalUnitPricePiasters: 4500,
                totalPricePiasters: 9000,
                isRemovedByStore: false,
                isSubstituted: false,
              },
            ],
          },
        ],
      },
    },
  ],
  "GET /api/v1/orders/{id}/tracking": [
    {
      name: "200 OK (Driver Assigned)",
      status: 200,
      statusText: "OK",
      schema: orderTrackingResponseSchema,
      body: {
        order: {
          id: 42,
          orderNumber: "OI-482910",
          displayStatus: "out_for_delivery",
          estimatedDeliveryAt: "2026-12-27T14:25:00.000Z",
          destination: { lat: 31.095, lng: 31.3035 },
        },
        timeline: [
          { displayStatus: "preparing_order", at: "2026-12-27T14:02:00.000Z" },
          { displayStatus: "out_for_delivery", at: "2026-12-27T14:12:00.000Z" },
        ],
        driver: {
          name: "محمود السيد",
          phone: "01098765432",
          lastPosition: {
            lat: 31.0962,
            lng: 31.3021,
            updatedAt: "2026-12-27T14:15:00.000Z",
          },
        },
        trackingMetrics: {
          distanceMode: "driver_to_customer",
          distanceMeters: 640,
          distanceRangeMeters: null,
          etaRangeMinutes: {
            min: 4,
            max: 14,
            bufferMinutes: 10,
          },
        },
      },
    },
  ],
  "POST /api/v1/orders/{id}/cancel": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ order: customerOrderViewSchema }).strict(),
      body: {
        order: {
          ...SAMPLE_CUSTOMER_ORDER,
          displayStatus: "cancelled",
          cancelledAt: "2026-12-27T14:01:00.000Z",
          cancelReason: "تم الإلغاء بناءً على طلب العميل",
        },
      },
    },
  ],
  "POST /api/v1/orders/{id}/confirm-receipt": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ order: customerOrderViewSchema }).strict(),
      body: {
        order: {
          ...SAMPLE_CUSTOMER_ORDER,
          displayStatus: "delivered",
          deliveredAt: "2026-12-27T14:22:00.000Z",
          customerConfirmedAt: "2026-12-27T14:25:00.000Z",
        },
      },
    },
  ],
  "POST /api/v1/orders/{id}/reorder": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: reorderResponseSchema,
      body: {
        ...SAMPLE_CART_BODY,
        added: [
          {
            variantId: 20,
            productId: 10,
            productName: "لبن جهينة كامل الدسم 1 لتر",
            variantLabel: "عبوة 1 لتر",
            storeId: 1,
            storeName: "سوبر ماركت البركة",
            quantity: 2,
          },
        ],
        skipped: [],
      },
    },
  ],
  "POST /api/v1/orders/{id}/rate": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: rateOrderResponseSchema,
      body: {
        message: "تم إرسال التقييم بنجاح",
        updated: false,
      },
    },
    {
      name: "200 OK (Updated)",
      status: 200,
      statusText: "OK",
      schema: rateOrderResponseSchema,
      description: "Returned when replacing an existing rating on the same order.",
      body: {
        message: "تم تحديث التقييم بنجاح",
        updated: true,
      },
    },
  ],
  "POST /api/v1/orders/{id}/issues": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z.object({ issue: customerIssueSchema }).strict(),
      body: { issue: SAMPLE_CUSTOMER_ISSUE },
    },
  ],
  "GET /api/v1/orders/{id}/issues": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ issues: z.array(customerIssueSchema) }).strict(),
      body: { issues: [SAMPLE_CUSTOMER_ISSUE] },
    },
  ],
};
