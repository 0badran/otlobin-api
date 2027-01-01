import { z } from "zod";
import {
  addressSnapshotSchema,
  checkoutIdempotencyPayloadSchema,
  commissionClaimSchema,
  isoDateTimeSchema,
  nullableIsoDateSchema,
  nullableIsoDateTimeSchema,
  parentOrderStatusSchema,
  stopStatusSchema,
  substitutionPreferenceSchema,
  vehicleTypeSchema,
} from "./shared.responses.ts";
import type { EndpointResponsesMap } from "./types.ts";

const companyMeSchema = z
  .object({
    company: z
      .object({
        id: z.number().int(),
        name: z.string(),
        companyName: z.string().nullable(),
        phone: z.string().nullable(),
        isActive: z.boolean(),
        hasDefaultPassword: z.boolean(),
        city: z.string().nullable(),
        addressText: z.string().nullable(),
        lat: z.number().nullable(),
        lng: z.number().nullable(),
        createdAt: isoDateTimeSchema,
        hasAddress: z.boolean(),
        driversCount: z.number().int(),
        availableDriversCount: z.number().int(),
      })
      .strict(),
  })
  .strict();

const companyPasswordSchema = z
  .object({
    message: z.string(),
    requiresRelogin: z.literal(false),
    hasDefaultPassword: z.literal(false),
  })
  .strict();

const companyAddressSchema = z
  .object({
    address: z
      .object({
        city: z.string().nullable(),
        addressText: z.string().nullable(),
        lat: z.number().nullable(),
        lng: z.number().nullable(),
      })
      .strict(),
    hasAddress: z.boolean(),
  })
  .strict();

const companyDriverListItemSchema = z
  .object({
    id: z.number().int(),
    name: z.string(),
    phone: z.string().nullable(),
    isActive: z.boolean(),
    vehicleType: vehicleTypeSchema.nullable(),
    isAvailable: z.boolean().nullable(),
    currentLat: z.number().nullable(),
    currentLng: z.number().nullable(),
    lastLocationAt: nullableIsoDateTimeSchema,
    activeOrdersCount: z.number().int(),
    isAssignable: z.boolean(),
  })
  .strict();

const companyDriverDetailSchema = z
  .object({
    driver: z
      .object({
        id: z.number().int(),
        name: z.string(),
        phone: z.string().nullable(),
        isActive: z.boolean(),
        createdAt: isoDateTimeSchema,
        photoUrl: z.string().nullable(),
        birthDate: nullableIsoDateSchema,
        age: z.number().int().nullable(),
        vehicleType: vehicleTypeSchema.nullable(),
        isAvailable: z.boolean(),
        lastLocation: z
          .object({
            lat: z.number(),
            lng: z.number(),
            at: nullableIsoDateTimeSchema,
          })
          .strict()
          .nullable(),
      })
      .strict(),
    stats: z
      .object({
        deliveredOrders: z.number().int(),
        returnedOrders: z.number().int(),
        returnedStops: z.number().int(),
        cancelledOrders: z.number().int(),
        activeOrders: z.number().int(),
      })
      .strict(),
  })
  .strict();

const createdCompanyDriverSchema = z
  .object({
    driver: z
      .object({
        id: z.number().int(),
        name: z.string(),
        phone: z.string().nullable(),
        profile: z
          .object({
            id: z.number().int(),
            userId: z.number().int(),
            vehicleType: vehicleTypeSchema,
            isAvailable: z.boolean(),
            currentLat: z.number().nullable(),
            currentLng: z.number().nullable(),
            lastLocationAt: nullableIsoDateTimeSchema,
            photoUrl: z.string().nullable(),
            birthDate: nullableIsoDateSchema,
          })
          .strict(),
      })
      .strict(),
  })
  .strict();

const updatedCompanyDriverSchema = z
  .object({
    driver: z
      .object({
        id: z.number().int(),
        name: z.string(),
        phone: z.string().nullable(),
        isActive: z.boolean(),
        isAvailable: z.boolean(),
        vehicleType: vehicleTypeSchema.nullable(),
      })
      .strict(),
  })
  .strict();

const availableOrderItemSchema = z
  .object({
    id: z.number().int(),
    orderNumber: z.string(),
    areaName: z.string(),
    storePayPiasters: z.number().int(),
    storesCount: z.number().int(),
    createdAt: isoDateTimeSchema,
  })
  .strict();

const companyOrderListItemSchema = z
  .object({
    id: z.number().int(),
    orderNumber: z.string(),
    status: parentOrderStatusSchema,
    driverId: z.number().int().nullable(),
    driverName: z.string().nullable(),
    stopsCount: z.number().int(),
    subtotalPiasters: z.number().int(),
    totalCustomerDuePiasters: z.number().int(),
    baseDeliveryFeePiasters: z.number().int(),
    extraStopsFeePiasters: z.number().int(),
    addressSnapshot: addressSnapshotSchema,
    createdAt: isoDateTimeSchema,
    deliveredAt: nullableIsoDateTimeSchema,
    collectionConfirmedAt: nullableIsoDateTimeSchema,
    hasPickedUpStops: z.boolean(),
    deliveryFeePiasters: z.number().int(),
    canReassign: z.boolean(),
  })
  .strict();

const shippingCompanyTimelineStatusSchema = z.enum([
  "ready_for_driver",
  "driver_assigned",
  "in_pickup",
  "out_for_delivery",
  "delivered",
  "returning",
  "returned",
  "cancelled",
]);

const shippingCompanyTimelineEntrySchema = z
  .object({
    status: shippingCompanyTimelineStatusSchema,
    fromStatus: shippingCompanyTimelineStatusSchema.nullable(),
    at: isoDateTimeSchema,
    note: z.string().nullable(),
    actorRole: z.string().nullable(),
  })
  .strict();

const companyOrderDetailSchema = z
  .object({
    order: z
      .object({
        id: z.number().int(),
        orderNumber: z.string(),
        customerId: z.number().int(),
        driverId: z.number().int().nullable(),
        driverAssignedAt: nullableIsoDateTimeSchema,
        driverNoPickupNotifiedAt: nullableIsoDateTimeSchema,
        deliveryZoneId: z.number().int(),
        deliveryAreaId: z.number().int(),
        addressSnapshot: addressSnapshotSchema,
        status: parentOrderStatusSchema,
        substitutionPreference: substitutionPreferenceSchema,
        stopsCount: z.number().int(),
        originalSubtotalPiasters: z.number().int(),
        subtotalPiasters: z.number().int(),
        baseDeliveryFeePiasters: z.number().int(),
        extraStopsFeePiasters: z.number().int(),
        appliedDebtPiasters: z.number().int(),
        totalCustomerDuePiasters: z.number().int(),
        totalDriverPayStoresPiasters: z.number().int(),
        totalPlatformCommissionPiasters: z.number().int(),
        selfCancelLockedAt: nullableIsoDateTimeSchema,
        estimatedDeliveryAt: nullableIsoDateTimeSchema,
        deliveredAt: nullableIsoDateTimeSchema,
        customerConfirmedAt: nullableIsoDateTimeSchema,
        collectionConfirmedAt: nullableIsoDateTimeSchema,
        collectionConfirmedBy: z.number().int().nullable(),
        cancelledAt: nullableIsoDateTimeSchema,
        cancelReason: z.string().nullable(),
        idempotencyKey: z.string().nullable(),
        idempotencyPayload: checkoutIdempotencyPayloadSchema.nullable(),
        createdAt: isoDateTimeSchema,
        updatedAt: isoDateTimeSchema,
        deliveryFeePiasters: z.number().int(),
        hasPickedUpStops: z.boolean(),
        canReassign: z.boolean(),
        stops: z.array(
          z
            .object({
              stopId: z.number().int(),
              stopCode: z.string(),
              status: stopStatusSchema,
              storeId: z.number().int(),
              storeName: z.string(),
              storeAddress: z.string().nullable(),
              storePhone: z.string(),
              storeLat: z.number(),
              storeLng: z.number(),
              driverPayStorePiasters: z.number().int(),
              returnedAt: nullableIsoDateTimeSchema,
            })
            .strict(),
        ),
        timeline: z.array(shippingCompanyTimelineEntrySchema),
      })
      .strict(),
  })
  .strict();

const assignDriverResponseSchema = z
  .object({
    order: z
      .object({
        id: z.number().int(),
        orderNumber: z.string(),
        status: parentOrderStatusSchema,
        driverId: z.number().int(),
        driverName: z.string(),
      })
      .strict(),
  })
  .strict();

const reassignDriverResponseSchema = z
  .object({
    order: z
      .object({
        id: z.number().int(),
        orderNumber: z.string(),
        status: parentOrderStatusSchema,
        driverId: z.number().int(),
        driverName: z.string(),
        previousDriverId: z.number().int(),
      })
      .strict(),
  })
  .strict();

const confirmCollectionResponseSchema = z
  .object({
    order: z
      .object({
        id: z.number().int(),
        orderNumber: z.string(),
        collectionConfirmedAt: nullableIsoDateTimeSchema,
      })
      .strict(),
  })
  .strict();

const weekBreakdownSchema = z
  .object({
    periodStart: isoDateTimeSchema,
    periodEnd: isoDateTimeSchema,
    amountPiasters: z.number().int(),
    entryCount: z.number().int(),
    ageWeeks: z.number().int(),
  })
  .strict();

const commissionSummaryResponseSchema = z
  .object({
    commission: z
      .object({
        outstandingPiasters: z.number().int(),
        entryCount: z.number().int(),
        byWeek: z.array(weekBreakdownSchema),
        oldestOpenWeek: weekBreakdownSchema.nullable(),
        pendingClaim: commissionClaimSchema.nullable(),
        canClaim: z.boolean(),
        recentClaims: z.array(commissionClaimSchema),
      })
      .strict(),
  })
  .strict();

const companyStatsResponseSchema = z
  .object({
    stats: z
      .object({
        period: z
          .object({
            from: isoDateTimeSchema,
            to: isoDateTimeSchema,
          })
          .strict(),
        orders: z
          .object({
            delivered: z.number().int(),
            returned: z.number().int(),
            cancelled: z.number().int(),
            active: z.number().int(),
          })
          .strict(),
        sales: z
          .object({
            grossSalesPiasters: z.number().int(),
            deliveryFeesPiasters: z.number().int(),
            netToCompanyPiasters: z.number().int(),
          })
          .strict(),
        returns: z
          .object({
            stops: z.number().int(),
            orders: z.number().int(),
            goodsValuePiasters: z.number().int(),
            lostDeliveryFeesPiasters: z.number().int(),
          })
          .strict(),
        owed: z
          .object({
            outstandingPiasters: z.number().int(),
            pendingClaimPiasters: z.number().int(),
            settledPiasters: z.number().int(),
          })
          .strict(),
      })
      .strict(),
  })
  .strict();

export const shippingCompanyResponses: EndpointResponsesMap = {
  "GET /api/v1/shipping-company/me": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: companyMeSchema,
    },
  ],
  "PATCH /api/v1/shipping-company/me/address": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: companyAddressSchema,
    },
  ],
  "PATCH /api/v1/shipping-company/me/password": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: companyPasswordSchema,
    },
  ],
  "GET /api/v1/shipping-company/drivers": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ drivers: z.array(companyDriverListItemSchema) }).strict(),
    },
  ],
  "POST /api/v1/shipping-company/drivers": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: createdCompanyDriverSchema,
    },
  ],
  "GET /api/v1/shipping-company/drivers/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: companyDriverDetailSchema,
    },
  ],
  "PATCH /api/v1/shipping-company/drivers/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: updatedCompanyDriverSchema,
    },
  ],
  "GET /api/v1/shipping-company/orders/available": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ orders: z.array(availableOrderItemSchema) }).strict(),
    },
  ],
  "GET /api/v1/shipping-company/orders": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ orders: z.array(companyOrderListItemSchema) }).strict(),
    },
  ],
  "GET /api/v1/shipping-company/orders/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: companyOrderDetailSchema,
    },
  ],
  "POST /api/v1/shipping-company/orders/{id}/assign-driver": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: assignDriverResponseSchema,
    },
  ],
  "PATCH /api/v1/shipping-company/orders/{id}/reassign-driver": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: reassignDriverResponseSchema,
    },
  ],
  "POST /api/v1/shipping-company/orders/{id}/confirm-collection": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: confirmCollectionResponseSchema,
    },
  ],
  "GET /api/v1/shipping-company/commission": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: commissionSummaryResponseSchema,
    },
  ],
  "POST /api/v1/shipping-company/commission/claims": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z.object({ claim: commissionClaimSchema }).strict(),
    },
  ],
  "GET /api/v1/shipping-company/commission/claims": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ claims: z.array(commissionClaimSchema) }).strict(),
    },
  ],
  "GET /api/v1/shipping-company/stats": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: companyStatsResponseSchema,
    },
  ],
};
