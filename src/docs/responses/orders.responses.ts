import { z } from "zod";
import { customerCartResponseSchema } from "./cart.responses.ts";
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

export const ordersResponses: EndpointResponsesMap = {
  "POST /api/v1/orders/checkout": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: checkoutResponseSchema,
    },
    {
      name: "200 OK (Idempotent Replay)",
      status: 200,
      statusText: "OK",
      schema: checkoutResponseSchema,
      description: "Returned when retrying with an idempotencyKey that already created an order.",
    },
  ],
  "GET /api/v1/orders": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: listCustomerOrdersResponseSchema,
    },
  ],
  "GET /api/v1/orders/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: customerOrderDetailResponseSchema,
    },
  ],
  "GET /api/v1/orders/{id}/tracking": [
    {
      name: "200 OK (Driver Assigned)",
      status: 200,
      statusText: "OK",
      schema: orderTrackingResponseSchema,
    },
  ],
  "POST /api/v1/orders/{id}/cancel": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ order: customerOrderViewSchema }).strict(),
    },
  ],
  "POST /api/v1/orders/{id}/confirm-receipt": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ order: customerOrderViewSchema }).strict(),
    },
  ],
  "POST /api/v1/orders/{id}/reorder": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: reorderResponseSchema,
    },
  ],
  "POST /api/v1/orders/{id}/rate": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: rateOrderResponseSchema,
    },
    {
      name: "200 OK (Updated)",
      status: 200,
      statusText: "OK",
      schema: rateOrderResponseSchema,
      description: "Returned when replacing an existing rating on the same order.",
    },
  ],
  "POST /api/v1/orders/{id}/issues": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z.object({ issue: customerIssueSchema }).strict(),
    },
  ],
  "GET /api/v1/orders/{id}/issues": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ issues: z.array(customerIssueSchema) }).strict(),
    },
  ],
};
