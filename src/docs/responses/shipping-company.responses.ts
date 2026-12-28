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
    isBanned: z.boolean(),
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
        isBanned: z.boolean(),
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

const SAMPLE_CLAIM = {
  id: 14,
  shippingCompanyId: 5,
  periodStart: "2026-12-21T22:00:00.000Z",
  periodEnd: "2026-12-28T22:00:00.000Z",
  amountPiasters: 12500,
  entryCount: 8,
  status: "pending",
  referenceNote: "تحويل فودافون كاش رقم 123456",
  submittedAt: "2026-12-27T18:00:00.000Z",
  reviewedAt: null,
  rejectionReason: null,
};

export const shippingCompanyResponses: EndpointResponsesMap = {
  "GET /api/v1/shipping-company/me": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: companyMeSchema,
      body: {
        company: {
          id: 5,
          name: "أحمد محمود",
          companyName: "شركة النور للتوصيل",
          phone: "01012345678",
          isActive: true,
          hasDefaultPassword: false,
          city: "نبروه",
          addressText: "شارع البحر - أمام موقف نبروه",
          lat: 31.095,
          lng: 31.3035,
          createdAt: "2026-12-10T10:00:00.000Z",
          hasAddress: true,
          driversCount: 6,
          availableDriversCount: 4,
        },
      },
    },
  ],
  "PATCH /api/v1/shipping-company/me/address": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: companyAddressSchema,
      body: {
        address: {
          city: "نبروه",
          addressText: "شارع البحر - أمام موقف نبروه",
          lat: 31.095,
          lng: 31.3035,
        },
        hasAddress: true,
      },
    },
  ],
  "PATCH /api/v1/shipping-company/me/password": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: companyPasswordSchema,
      body: {
        message: "Password changed successfully.",
        requiresRelogin: false,
        hasDefaultPassword: false,
      },
    },
  ],
  "GET /api/v1/shipping-company/drivers": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ drivers: z.array(companyDriverListItemSchema) }).strict(),
      body: {
        drivers: [
          {
            id: 17,
            name: "محمود السيد",
            phone: "01098765432",
            isActive: true,
            isBanned: false,
            vehicleType: "motorcycle",
            isAvailable: true,
            currentLat: 31.0962,
            currentLng: 31.3021,
            lastLocationAt: "2026-12-27T14:15:00.000Z",
            activeOrdersCount: 1,
            isAssignable: true,
          },
        ],
      },
    },
  ],
  "POST /api/v1/shipping-company/drivers": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: createdCompanyDriverSchema,
      body: {
        driver: {
          id: 18,
          name: "كريم حسن",
          phone: "01122334455",
          profile: {
            id: 12,
            userId: 18,
            vehicleType: "motorcycle",
            isAvailable: true,
            currentLat: null,
            currentLng: null,
            lastLocationAt: null,
            photoUrl: null,
            birthDate: null,
          },
        },
      },
    },
  ],
  "GET /api/v1/shipping-company/drivers/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: companyDriverDetailSchema,
      body: {
        driver: {
          id: 17,
          name: "محمود السيد",
          phone: "01098765432",
          isActive: true,
          isBanned: false,
          createdAt: "2026-12-12T09:00:00.000Z",
          photoUrl: "/uploads/avatars/driver-17.webp",
          birthDate: "1998-05-14",
          age: 28,
          vehicleType: "motorcycle",
          isAvailable: true,
          lastLocation: {
            lat: 31.0962,
            lng: 31.3021,
            at: "2026-12-27T14:15:00.000Z",
          },
        },
        stats: {
          deliveredOrders: 48,
          returnedOrders: 2,
          returnedStops: 3,
          cancelledOrders: 1,
          activeOrders: 1,
        },
      },
    },
  ],
  "PATCH /api/v1/shipping-company/drivers/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: updatedCompanyDriverSchema,
      body: {
        driver: {
          id: 17,
          name: "محمود السيد",
          phone: "01098765432",
          isActive: true,
          isAvailable: false,
          vehicleType: "motorcycle",
        },
      },
    },
  ],
  "GET /api/v1/shipping-company/orders/available": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ orders: z.array(availableOrderItemSchema) }).strict(),
      body: {
        orders: [
          {
            id: 42,
            orderNumber: "OI-482910",
            areaName: "مدينة نبروه",
            storePayPiasters: 16200,
            storesCount: 2,
            createdAt: "2026-12-27T14:00:00.000Z",
          },
        ],
      },
    },
  ],
  "GET /api/v1/shipping-company/orders": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ orders: z.array(companyOrderListItemSchema) }).strict(),
      body: {
        orders: [
          {
            id: 42,
            orderNumber: "OI-482910",
            status: "driver_assigned",
            driverId: 17,
            driverName: "محمود السيد",
            stopsCount: 2,
            subtotalPiasters: 18000,
            totalCustomerDuePiasters: 20500,
            baseDeliveryFeePiasters: 1500,
            extraStopsFeePiasters: 1000,
            addressSnapshot: SAMPLE_ADDRESS_SNAPSHOT,
            createdAt: "2026-12-27T14:00:00.000Z",
            deliveredAt: null,
            collectionConfirmedAt: null,
            hasPickedUpStops: false,
            deliveryFeePiasters: 2500,
            canReassign: true,
          },
        ],
      },
    },
  ],
  "GET /api/v1/shipping-company/orders/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: companyOrderDetailSchema,
      body: {
        order: {
          id: 42,
          orderNumber: "OI-482910",
          customerId: 9,
          driverId: 17,
          driverAssignedAt: "2026-12-27T14:05:00.000Z",
          driverNoPickupNotifiedAt: null,
          deliveryZoneId: 1,
          deliveryAreaId: 1,
          addressSnapshot: SAMPLE_ADDRESS_SNAPSHOT,
          status: "driver_assigned",
          substitutionPreference: "refund",
          stopsCount: 2,
          originalSubtotalPiasters: 18000,
          subtotalPiasters: 18000,
          baseDeliveryFeePiasters: 1500,
          extraStopsFeePiasters: 1000,
          appliedDebtPiasters: 0,
          totalCustomerDuePiasters: 20500,
          totalDriverPayStoresPiasters: 16200,
          totalPlatformCommissionPiasters: 1800,
          selfCancelLockedAt: null,
          estimatedDeliveryAt: "2026-12-27T14:40:00.000Z",
          deliveredAt: null,
          customerConfirmedAt: null,
          collectionConfirmedAt: null,
          collectionConfirmedBy: null,
          cancelledAt: null,
          cancelReason: null,
          idempotencyKey: null,
          idempotencyPayload: null,
          createdAt: "2026-12-27T14:00:00.000Z",
          updatedAt: "2026-12-27T14:05:00.000Z",
          deliveryFeePiasters: 2500,
          hasPickedUpStops: false,
          canReassign: true,
          stops: [
            {
              stopId: 88,
              stopCode: "OI-482910-1",
              status: "accepted",
              storeId: 1,
              storeName: "سوبر ماركت البركة",
              storeAddress: "نبروه - شارع الثورة",
              storePhone: "01055551111",
              storeLat: 31.0942,
              storeLng: 31.3041,
              driverPayStorePiasters: 8100,
              returnedAt: null,
            },
            {
              stopId: 89,
              stopCode: "OI-482910-2",
              status: "accepted",
              storeId: 2,
              storeName: "مخبز الخير",
              storeAddress: "نبروه - ميدان الساعة",
              storePhone: "01055552222",
              storeLat: 31.0961,
              storeLng: 31.3029,
              driverPayStorePiasters: 8100,
              returnedAt: null,
            },
          ],
          timeline: [
            {
              status: "ready_for_driver",
              fromStatus: null,
              at: "2026-12-27T14:03:00.000Z",
              note: null,
              actorRole: "store_user",
            },
            {
              status: "driver_assigned",
              fromStatus: "ready_for_driver",
              at: "2026-12-27T14:05:00.000Z",
              note: "Assigned to driver محمد علي",
              actorRole: "shipping_company",
            },
          ],
        },
      },
    },
  ],
  "POST /api/v1/shipping-company/orders/{id}/assign-driver": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: assignDriverResponseSchema,
      body: {
        order: {
          id: 42,
          orderNumber: "OI-482910",
          status: "driver_assigned",
          driverId: 17,
          driverName: "محمود السيد",
        },
      },
    },
  ],
  "PATCH /api/v1/shipping-company/orders/{id}/reassign-driver": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: reassignDriverResponseSchema,
      body: {
        order: {
          id: 42,
          orderNumber: "OI-482910",
          status: "driver_assigned",
          driverId: 18,
          driverName: "كريم حسن",
          previousDriverId: 17,
        },
      },
    },
  ],
  "POST /api/v1/shipping-company/orders/{id}/confirm-collection": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: confirmCollectionResponseSchema,
      body: {
        order: {
          id: 42,
          orderNumber: "OI-482910",
          collectionConfirmedAt: "2026-12-27T16:10:00.000Z",
        },
      },
    },
  ],
  "GET /api/v1/shipping-company/commission": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: commissionSummaryResponseSchema,
      body: {
        commission: {
          outstandingPiasters: 12500,
          entryCount: 8,
          byWeek: [
            {
              periodStart: "2026-12-21T22:00:00.000Z",
              periodEnd: "2026-12-28T22:00:00.000Z",
              amountPiasters: 12500,
              entryCount: 8,
              ageWeeks: 0,
            },
          ],
          oldestOpenWeek: {
            periodStart: "2026-12-21T22:00:00.000Z",
            periodEnd: "2026-12-28T22:00:00.000Z",
            amountPiasters: 12500,
            entryCount: 8,
            ageWeeks: 0,
          },
          pendingClaim: SAMPLE_CLAIM,
          canClaim: false,
          recentClaims: [SAMPLE_CLAIM],
        },
      },
    },
  ],
  "POST /api/v1/shipping-company/commission/claims": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z.object({ claim: commissionClaimSchema }).strict(),
      body: {
        claim: SAMPLE_CLAIM,
      },
    },
  ],
  "GET /api/v1/shipping-company/commission/claims": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ claims: z.array(commissionClaimSchema) }).strict(),
      body: {
        claims: [
          SAMPLE_CLAIM,
          {
            ...SAMPLE_CLAIM,
            id: 13,
            periodStart: "2026-12-14T22:00:00.000Z",
            periodEnd: "2026-12-21T22:00:00.000Z",
            amountPiasters: 9400,
            entryCount: 6,
            status: "accepted",
            submittedAt: "2026-12-20T18:00:00.000Z",
            reviewedAt: "2026-12-21T10:30:00.000Z",
          },
        ],
      },
    },
  ],
  "GET /api/v1/shipping-company/stats": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: companyStatsResponseSchema,
      body: {
        stats: {
          period: {
            from: "2026-12-20T22:00:00.000Z",
            to: "2026-12-27T22:00:00.000Z",
          },
          orders: {
            delivered: 35,
            returned: 2,
            cancelled: 1,
            active: 3,
          },
          sales: {
            grossSalesPiasters: 420000,
            deliveryFeesPiasters: 72000,
            netToCompanyPiasters: 59500,
          },
          returns: {
            stops: 3,
            orders: 2,
            goodsValuePiasters: 18500,
            lostDeliveryFeesPiasters: 4000,
          },
          owed: {
            outstandingPiasters: 12500,
            pendingClaimPiasters: 12500,
            settledPiasters: 9400,
          },
        },
      },
    },
  ],
};
