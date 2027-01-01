import { z } from "zod";
import {
  addressSnapshotSchema,
  checkoutIdempotencyPayloadSchema,
  isoDateTimeSchema,
  nullableIsoDateSchema,
  nullableIsoDateTimeSchema,
  parentOrderStatusSchema,
  stopCancelReasonSchema,
  stopStatusSchema,
  substitutionPreferenceSchema,
  vehicleTypeSchema,
} from "./shared.responses.ts";
import type { EndpointResponsesMap } from "./types.ts";

export const fullParentOrderRowSchema = z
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
  })
  .strict();

const driverProfileRowSchema = z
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
  .strict();

const driverStopRowSchema = z
  .object({
    id: z.number().int(),
    parentOrderId: z.number().int(),
    storeId: z.number().int(),
    stopCode: z.string(),
    sequenceOrder: z.number().int(),
    status: stopStatusSchema,
    customerResolutionPending: z.boolean(),
    originalSubtotalPiasters: z.number().int(),
    subtotalPiasters: z.number().int(),
    commissionPiasters: z.number().int(),
    driverPayStorePiasters: z.number().int(),
    storeViewedAt: nullableIsoDateTimeSchema,
    reminder1mSentAt: nullableIsoDateTimeSchema,
    reminder3mSentAt: nullableIsoDateTimeSchema,
    adminSlaNotifiedAt: nullableIsoDateTimeSchema,
    slaDeadlineAt: isoDateTimeSchema,
    respondedAt: nullableIsoDateTimeSchema,
    driverArrivedAt: nullableIsoDateTimeSchema,
    isOutOfGeofence: z.boolean(),
    arrivalDistanceMeters: z.number().int().nullable(),
    pickedUpAt: nullableIsoDateTimeSchema,
    returnedAt: nullableIsoDateTimeSchema,
    cancelReason: z.string().nullable(),
    cancelReasonCode: stopCancelReasonSchema.nullable(),
    replacementAttempt: z.number().int(),
    replacedFromStoreName: z.string().nullable(),
    createdAt: isoDateTimeSchema,
    updatedAt: isoDateTimeSchema,
    storeName: z.string(),
    storeAddress: z.string().nullable(),
  })
  .strict();

const driverProfileViewSchema = z
  .object({
    id: z.number().int(),
    name: z.string(),
    phone: z.string().nullable(),
    hasDefaultPassword: z.boolean(),
    vehicleType: vehicleTypeSchema.nullable(),
    isAvailable: z.boolean().nullable(),
    photoUrl: z.string().nullable(),
    birthDate: nullableIsoDateSchema,
    currentLat: z.number().nullable(),
    currentLng: z.number().nullable(),
    lastLocationAt: nullableIsoDateTimeSchema,
    age: z.number().int().nullable(),
  })
  .strict();

const driverActiveOrderSchema = fullParentOrderRowSchema
  .extend({
    pickupProgress: z
      .object({
        pickedUpStops: z.number().int(),
        totalStops: z.number().int(),
      })
      .strict(),
    customer: z
      .object({
        name: z.string(),
        phone: z.string().nullable(),
        secondaryPhone: z.string().nullable(),
      })
      .strict()
      .nullable(),
    stops: z.array(driverStopRowSchema),
  })
  .strict();

const SAMPLE_ADDRESS_SNAPSHOT = {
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
};

const SAMPLE_PARENT_ORDER = {
  id: 42,
  orderNumber: "OI-482910",
  customerId: 9,
  driverId: 17,
  driverAssignedAt: "2026-12-27T14:05:00.000Z",
  driverNoPickupNotifiedAt: null,
  deliveryZoneId: 1,
  deliveryAreaId: 1,
  addressSnapshot: SAMPLE_ADDRESS_SNAPSHOT,
  status: "delivered",
  substitutionPreference: "refund",
  stopsCount: 1,
  originalSubtotalPiasters: 9000,
  subtotalPiasters: 9000,
  baseDeliveryFeePiasters: 1500,
  extraStopsFeePiasters: 0,
  appliedDebtPiasters: 0,
  totalCustomerDuePiasters: 10500,
  totalDriverPayStoresPiasters: 8100,
  totalPlatformCommissionPiasters: 900,
  selfCancelLockedAt: "2026-12-27T14:02:00.000Z",
  estimatedDeliveryAt: "2026-12-27T14:25:00.000Z",
  deliveredAt: "2026-12-27T14:22:00.000Z",
  customerConfirmedAt: null,
  collectionConfirmedAt: null,
  collectionConfirmedBy: null,
  cancelledAt: null,
  cancelReason: null,
  idempotencyKey: null,
  idempotencyPayload: null,
  createdAt: "2026-12-27T14:00:00.000Z",
  updatedAt: "2026-12-27T14:22:00.000Z",
};

export const driverResponses: EndpointResponsesMap = {
  "POST /api/v1/driver/location": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ driverProfile: driverProfileRowSchema }).strict(),
      body: {
        driverProfile: {
          id: 12,
          userId: 17,
          vehicleType: "motorcycle",
          isAvailable: true,
          currentLat: 31.0962,
          currentLng: 31.3021,
          lastLocationAt: "2026-12-27T14:15:00.000Z",
          photoUrl: "/uploads/drivers/driver-17.webp",
          birthDate: "1998-05-14",
        },
      },
    },
  ],
  "GET /api/v1/driver/orders/active": [
    {
      name: "200 OK (Assigned — Customer Visible Immediately)",
      status: 200,
      statusText: "OK",
      schema: z.object({ orders: z.array(driverActiveOrderSchema) }).strict(),
      description: "Customer contact and addressSnapshot are visible immediately upon driver assignment.",
      body: {
        orders: [
          {
            ...SAMPLE_PARENT_ORDER,
            status: "driver_assigned",
            deliveredAt: null,
            pickupProgress: { pickedUpStops: 0, totalStops: 1 },
            customer: {
              name: "محمد علي",
              phone: "01012345678",
              secondaryPhone: null,
            },
            stops: [
              {
                id: 88,
                parentOrderId: 42,
                storeId: 1,
                stopCode: "OI-482910-1",
                sequenceOrder: 1,
                status: "accepted",
                customerResolutionPending: false,
                originalSubtotalPiasters: 9000,
                subtotalPiasters: 9000,
                commissionPiasters: 900,
                driverPayStorePiasters: 8100,
                storeViewedAt: "2026-12-27T14:00:30.000Z",
                reminder1mSentAt: null,
                reminder3mSentAt: null,
                adminSlaNotifiedAt: null,
                slaDeadlineAt: "2026-12-27T14:05:00.000Z",
                respondedAt: "2026-12-27T14:01:00.000Z",
                driverArrivedAt: null,
                isOutOfGeofence: false,
                arrivalDistanceMeters: null,
                pickedUpAt: null,
                returnedAt: null,
                cancelReason: null,
                cancelReasonCode: null,
                replacementAttempt: 0,
                replacedFromStoreName: null,
                createdAt: "2026-12-27T14:00:00.000Z",
                updatedAt: "2026-12-27T14:01:00.000Z",
                storeName: "سوبر ماركت البركة",
                storeAddress: "نبروه - شارع الثورة",
              },
            ],
          },
        ],
      },
    },
    {
      name: "200 OK (Out For Delivery)",
      status: 200,
      statusText: "OK",
      schema: z.object({ orders: z.array(driverActiveOrderSchema) }).strict(),
      body: {
        orders: [
          {
            ...SAMPLE_PARENT_ORDER,
            status: "out_for_delivery",
            deliveredAt: null,
            pickupProgress: { pickedUpStops: 1, totalStops: 1 },
            customer: {
              name: "محمد علي",
              phone: "01012345678",
              secondaryPhone: null,
            },
            stops: [
              {
                id: 88,
                parentOrderId: 42,
                storeId: 1,
                stopCode: "OI-482910-1",
                sequenceOrder: 1,
                status: "picked_up",
                customerResolutionPending: false,
                originalSubtotalPiasters: 9000,
                subtotalPiasters: 9000,
                commissionPiasters: 900,
                driverPayStorePiasters: 8100,
                storeViewedAt: "2026-12-27T14:00:30.000Z",
                reminder1mSentAt: null,
                reminder3mSentAt: null,
                adminSlaNotifiedAt: null,
                slaDeadlineAt: "2026-12-27T14:05:00.000Z",
                respondedAt: "2026-12-27T14:01:00.000Z",
                driverArrivedAt: "2026-12-27T14:10:00.000Z",
                isOutOfGeofence: false,
                arrivalDistanceMeters: 35,
                pickedUpAt: "2026-12-27T14:12:00.000Z",
                returnedAt: null,
                cancelReason: null,
                cancelReasonCode: null,
                replacementAttempt: 0,
                replacedFromStoreName: null,
                createdAt: "2026-12-27T14:00:00.000Z",
                updatedAt: "2026-12-27T14:12:00.000Z",
                storeName: "سوبر ماركت البركة",
                storeAddress: "نبروه - شارع الثورة",
              },
            ],
          },
        ],
      },
    },
  ],
  "POST /api/v1/driver/stops/{stopId}/arrive": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          stopId: z.number().int(),
          stopCode: z.string(),
          storeName: z.string(),
          driverPayStorePiasters: z.number().int(),
          pickupCode: z.string(),
          distanceMeters: z.number(),
          isOutOfGeofence: z.boolean(),
          parentOrderId: z.number().int(),
          storeId: z.number().int(),
        })
        .strict(),
      body: {
        stopId: 88,
        stopCode: "OI-482910-1",
        storeName: "سوبر ماركت البركة",
        driverPayStorePiasters: 8100,
        pickupCode: "1234",
        distanceMeters: 35,
        isOutOfGeofence: false,
        parentOrderId: 42,
        storeId: 1,
      },
    },
  ],
  "POST /api/v1/driver/stops/{stopId}/arrive-return": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          stopId: z.number().int(),
          stopCode: z.string(),
          storeName: z.string(),
          driverPayStorePiasters: z.number().int(),
          returnCode: z.string(),
          distanceMeters: z.number(),
          isOutOfGeofence: z.boolean(),
          parentOrderId: z.number().int(),
          storeId: z.number().int(),
        })
        .strict(),
      body: {
        stopId: 88,
        stopCode: "OI-482910-1",
        storeName: "سوبر ماركت البركة",
        driverPayStorePiasters: 8100,
        returnCode: "4321",
        distanceMeters: 35,
        isOutOfGeofence: false,
        parentOrderId: 42,
        storeId: 1,
      },
    },
  ],
  "POST /api/v1/driver/orders/{parentOrderId}/deliver": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ order: fullParentOrderRowSchema }).strict(),
      body: { order: SAMPLE_PARENT_ORDER },
    },
  ],
  "POST /api/v1/driver/orders/{parentOrderId}/fail-delivery": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          order: fullParentOrderRowSchema,
          returningStops: z.array(
            z
              .object({
                stopId: z.number().int(),
                storeId: z.number().int(),
                stopCode: z.string(),
              })
              .strict(),
          ),
          customerAutoBanned: z.boolean(),
          addedDebtPiasters: z.number().int(),
        })
        .strict(),
      body: {
        order: { ...SAMPLE_PARENT_ORDER, status: "returning", deliveredAt: null },
        returningStops: [
          { stopId: 88, storeId: 1, stopCode: "OI-482910-1" },
        ],
        customerAutoBanned: false,
        addedDebtPiasters: 1500,
      },
    },
  ],
  "GET /api/v1/driver/profile": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ profile: driverProfileViewSchema }).strict(),
      body: {
        profile: {
          id: 17,
          name: "محمود السيد",
          phone: "01098765432",
          hasDefaultPassword: false,
          vehicleType: "motorcycle",
          isAvailable: true,
          photoUrl: "/uploads/drivers/driver-17.webp",
          birthDate: "1998-05-14",
          currentLat: 31.0962,
          currentLng: 31.3021,
          lastLocationAt: "2026-12-27T14:15:00.000Z",
          age: 28,
        },
      },
    },
  ],
  "PATCH /api/v1/driver/profile": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ profile: driverProfileViewSchema }).strict(),
      body: {
        profile: {
          id: 17,
          name: "محمود السيد",
          phone: "01098765432",
          hasDefaultPassword: false,
          vehicleType: "motorcycle",
          isAvailable: true,
          photoUrl: "/uploads/drivers/driver-17.webp",
          birthDate: "1998-05-14",
          currentLat: 31.0962,
          currentLng: 31.3021,
          lastLocationAt: "2026-12-27T14:15:00.000Z",
          age: 28,
        },
      },
    },
  ],
  "POST /api/v1/driver/profile/photo": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ photoUrl: z.string() }).strict(),
      body: { photoUrl: "/uploads/drivers/driver-17.webp" },
    },
  ],
  "PATCH /api/v1/driver/password": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          message: z.string(),
          requiresRelogin: z.literal(false),
          hasDefaultPassword: z.literal(false),
        })
        .strict(),
      body: {
        message: "تم تغيير كلمة المرور بنجاح",
        requiresRelogin: false,
        hasDefaultPassword: false,
      },
    },
  ],
};
