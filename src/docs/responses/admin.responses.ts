import { z } from "zod";
import { MESSAGES } from "../../locales/ar.ts";
import { fullParentOrderRowSchema } from "./driver.responses.ts";
import {
  adminAlertEmailEventSchema,
  commissionClaimSchema,
  isoDateTimeSchema,
  ledgerEntryTypeSchema,
  manualStoreOverrideSchema,
  messageResponseSchema,
  nullableIsoDateTimeSchema,
  orderIssueStatusSchema,
  orderIssueTypeSchema,
  parentOrderStatusSchema,
  storeJoinRequestStatusSchema,
  userRoleSchema,
} from "./shared.responses.ts";
import {
  masterProductRowSchema,
  masterProductVariantRowSchema,
  returnedStopItemSchema,
  storeSafeBaseSchema,
  storeSafeProductSchema,
} from "./store.responses.ts";
import type { EndpointResponsesMap } from "./types.ts";

const platformSettingsSchema = z
  .object({
    id: z.number().int(),
    minOrderEnabled: z.boolean(),
    minOrderAmountPiasters: z.number().int().nullable(),
    maxOrderEnabled: z.boolean(),
    maxOrderAmountPiasters: z.number().int().nullable(),
    extraStoreFeePiasters: z.number().int(),
    maxStoresPerOrder: z.number().int(),
    fallbackCommissionBps: z.number().int().optional(),
    storeSlaMinutes: z.number().int(),
    storeReplacementAttempts: z.number().int(),
    driverPickupNudgeMinutes: z.number().int(),
    geofenceSoftMeters: z.number().int(),
    geofenceHardMeters: z.number().int(),
    autoBanFailedCodThreshold: z.number().int(),
    showDeliveryFeeBeforeCart: z.boolean(),
    baseDeliveryMinutes: z.number().int(),
    extraStopDeliveryMinutes: z.number().int(),
    deliveryTimeBufferMinutes: z.number().int(),
    maxStoreDistanceKm: z.number().nullable(),
    archivedProductRetentionDays: z.number().int(),
    supportPhone: z.string().nullable(),
    supportWhatsapp: z.string().nullable(),
    supportEmail: z.string().nullable(),
    termsUrl: z.string().nullable(),
    adminAlertEmails: z.array(z.email()).optional(),
    adminAlertEmailEvents: z.array(adminAlertEmailEventSchema).optional(),
    updatedAt: isoDateTimeSchema,
  })
  .strict();

const adminCategorySchema = z
  .object({
    id: z.number().int(),
    slug: z.string(),
    name: z.string(),
    iconUrl: z.string().nullable(),
    defaultCommissionBps: z.number().int().optional(),
    allowMultiStop: z.boolean(),
    sortOrder: z.number().int(),
    isActive: z.boolean(),
    createdAt: isoDateTimeSchema,
  })
  .strict();

const adminBannerSchema = z
  .object({
    id: z.number().int(),
    imageUrl: z.string(),
    sortOrder: z.number().int(),
    isActive: z.boolean(),
    createdAt: isoDateTimeSchema,
    updatedAt: isoDateTimeSchema,
  })
  .strict();

const deliveryZoneRowSchema = z
  .object({
    id: z.number().int(),
    name: z.string(),
    baseDeliveryFeePiasters: z.number().int(),
    extraStoreFeePiastersOverride: z.number().int().nullable(),
    isActive: z.boolean(),
    createdAt: isoDateTimeSchema,
    updatedAt: isoDateTimeSchema,
  })
  .strict();

const deliveryAreaRowSchema = z
  .object({
    id: z.number().int(),
    deliveryZoneId: z.number().int(),
    name: z.string(),
    lat: z.number().nullable(),
    lng: z.number().nullable(),
    radiusMeters: z.number().int(),
    boundaryCode: z.string().nullable(),
    isActive: z.boolean(),
    createdAt: isoDateTimeSchema,
  })
  .strict();

const adminStoreRowSchema = storeSafeBaseSchema
  .extend({
    commissionBpsOverride: z.number().int().nullable(),
    manualOverride: manualStoreOverrideSchema,
  })
  .strict();

const adminProductRowSchema = storeSafeProductSchema
  .extend({
    commissionBpsOverride: z.number().int().nullable(),
  })
  .strict();

const masterProductChangeSchema = z
  .object({
    field: z.string(),
    from: z.string().nullable(),
    to: z.string().nullable(),
  })
  .strict();

const adminOwnerUserSchema = z
  .object({
    id: z.number().int(),
    phone: z.string().nullable(),
    name: z.string(),
    hasDefaultPassword: z.boolean(),
  })
  .strict();

const resetPasswordResultSchema = z
  .object({
    message: z.string(),
    userId: z.number().int(),
    role: userRoleSchema,
    phone: z.string(),
    hasDefaultPassword: z.literal(true),
  })
  .strict();

const adminClaimWithCompanySchema = commissionClaimSchema
  .extend({
    companyName: z.string().nullable(),
    companyPhone: z.string().nullable(),
  })
  .strict();

const adminOrderIssueRowSchema = z
  .object({
    id: z.number().int(),
    parentOrderId: z.number().int(),
    orderStopId: z.number().int().nullable(),
    customerId: z.number().int(),
    issueType: orderIssueTypeSchema,
    description: z.string(),
    photoUrl: z.string().nullable(),
    status: orderIssueStatusSchema,
    adminReply: z.string().nullable(),
    repliedAt: nullableIsoDateTimeSchema,
    adminNote: z.string().nullable(),
    resolvedByAdminId: z.number().int().nullable(),
    createdAt: isoDateTimeSchema,
    updatedAt: isoDateTimeSchema,
  })
  .strict();

const SAMPLE_FULL_ORDER = {
  id: 42,
  orderNumber: "EZ-482910",
  customerId: 9,
  driverId: 18,
  driverAssignedAt: "2026-12-27T14:10:00.000Z",
  driverNoPickupNotifiedAt: null,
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
  status: "driver_assigned",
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
  deliveredAt: null,
  customerConfirmedAt: null,
  collectionConfirmedAt: null,
  collectionConfirmedBy: null,
  cancelledAt: null,
  cancelReason: null,
  idempotencyKey: null,
  idempotencyPayload: null,
  createdAt: "2026-12-27T14:00:00.000Z",
  updatedAt: "2026-12-27T14:10:00.000Z",
};

export const adminResponses: EndpointResponsesMap = {
  // --- Config (15) ---
  "GET /api/v1/admin/settings": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ settings: platformSettingsSchema }).strict(),
    },
  ],
  "PATCH /api/v1/admin/settings": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ settings: platformSettingsSchema }).strict(),
    },
  ],
  "GET /api/v1/admin/categories": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ categories: z.array(adminCategorySchema) }).strict(),
    },
  ],
  "POST /api/v1/admin/categories": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z.object({ category: adminCategorySchema }).strict(),
    },
  ],
  "PATCH /api/v1/admin/categories/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ category: adminCategorySchema }).strict(),
    },
  ],
  "GET /api/v1/admin/banners": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ banners: z.array(adminBannerSchema) }).strict(),
    },
  ],
  "POST /api/v1/admin/banners": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z.object({ banner: adminBannerSchema }).strict(),
    },
  ],
  "PATCH /api/v1/admin/banners/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ banner: adminBannerSchema }).strict(),
    },
  ],
  "POST /api/v1/admin/banners/{id}/image": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ banner: adminBannerSchema }).strict(),
    },
  ],
  "DELETE /api/v1/admin/banners/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: messageResponseSchema,
    },
  ],
  "GET /api/v1/admin/delivery-zones": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          zones: z.array(deliveryZoneRowSchema),
          areas: z.array(deliveryAreaRowSchema),
        })
        .strict(),
    },
  ],
  "POST /api/v1/admin/delivery-zones": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z.object({ zone: deliveryZoneRowSchema }).strict(),
    },
  ],
  "PATCH /api/v1/admin/delivery-zones/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ zone: deliveryZoneRowSchema }).strict(),
    },
  ],
  "POST /api/v1/admin/delivery-areas": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z.object({ area: deliveryAreaRowSchema }).strict(),
    },
  ],
  "PATCH /api/v1/admin/delivery-areas/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ area: deliveryAreaRowSchema }).strict(),
    },
  ],

  // --- Catalog (12, including the 5 previously undocumented routes) ---
  "GET /api/v1/admin/master-products": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ masterProducts: z.array(masterProductRowSchema) }).strict(),
    },
  ],
  "GET /api/v1/admin/master-products/drafts": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          count: z.number().int(),
          drafts: z.array(masterProductRowSchema.extend({ storeName: z.string().nullable() })),
        })
        .strict(),
    },
  ],
  "POST /api/v1/admin/master-products": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z.object({ masterProduct: masterProductRowSchema }).strict(),
    },
  ],
  "POST /api/v1/admin/master-products/{id}/approve": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          masterProduct: masterProductRowSchema,
          notifiedStoreId: z.number().int().nullable(),
          changes: z.array(masterProductChangeSchema),
        })
        .strict(),
    },
  ],
  "PATCH /api/v1/admin/master-products/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          masterProduct: masterProductRowSchema,
          changes: z.array(masterProductChangeSchema),
        })
        .strict(),
    },
  ],
  "POST /api/v1/admin/master-products/{id}/reject": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          masterProduct: masterProductRowSchema,
          reason: z.string(),
          notifiedStoreId: z.number().int().nullable(),
        })
        .strict(),
    },
  ],
  "DELETE /api/v1/admin/master-products/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ deleted: z.literal(true), masterProductId: z.number().int() }).strict(),
    },
  ],
  "POST /api/v1/admin/master-products/{id}/merge": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          merged: z.literal(true),
          masterProduct: masterProductRowSchema,
          movedProducts: z.number().int(),
          remappedVariants: z.number().int(),
          removedMasterProductId: z.number().int(),
        })
        .strict(),
    },
  ],
  "POST /api/v1/admin/master-products/import": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z.object({ imported: z.number().int() }).strict(),
    },
  ],
  "POST /api/v1/admin/products/{id}/promote-to-master": [
    {
      name: "201 Created (Promoted)",
      status: 201,
      statusText: "Created",
      schema: z
        .object({
          masterProduct: masterProductRowSchema,
          variants: z.array(masterProductVariantRowSchema),
          alreadyLinked: z.literal(false),
        })
        .strict(),
    },
    {
      name: "201 Created (Already Linked)",
      status: 201,
      statusText: "Created",
      schema: z
        .object({
          masterProduct: masterProductRowSchema,
          alreadyLinked: z.literal(true),
        })
        .strict(),
    },
  ],
  "GET /api/v1/admin/products/featured": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          products: z.array(
            z
              .object({
                productId: z.number().int(),
                name: z.string(),
                storeId: z.number().int(),
                storeName: z.string(),
                isAvailable: z.boolean(),
                isFeatured: z.boolean(),
                featuredSortOrder: z.number().int(),
                featuredLabel: z.string().nullable(),
                imageUrl: z.string().nullable(),
                variantLabel: z.string().nullable(),
                pricePiasters: z.number().int().nullable(),
              })
              .strict(),
          ),
        })
        .strict(),
    },
  ],
  "PATCH /api/v1/admin/products/{id}/featured": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ product: adminProductRowSchema }).strict(),
    },
  ],

  // --- Operations (26) ---
  "POST /api/v1/admin/stores": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z
        .object({
          store: adminStoreRowSchema,
          ownerUser: adminOwnerUserSchema,
        })
        .strict(),
    },
  ],
  "GET /api/v1/admin/store-join-requests": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          requests: z.array(
            z
              .object({
                id: z.number().int(),
                categoryId: z.number().int(),
                categoryName: z.string().nullable(),
                name: z.string(),
                phone: z.string(),
                email: z.string().nullable(),
                addressText: z.string().nullable(),
                lat: z.number(),
                lng: z.number(),
                ownerName: z.string().nullable(),
                ownerPhone: z.string(),
                hasDefaultPassword: z.boolean(),
                notes: z.string().nullable(),
                status: storeJoinRequestStatusSchema,
                rejectionReason: z.string().nullable(),
                reviewedByAdminId: z.number().int().nullable(),
                reviewedAt: nullableIsoDateTimeSchema,
                createdStoreId: z.number().int().nullable(),
                createdAt: isoDateTimeSchema,
                updatedAt: isoDateTimeSchema,
              })
              .strict(),
          ),
        })
        .strict(),
    },
  ],
  "POST /api/v1/admin/store-join-requests/{id}/approve": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          request: z
            .object({
              id: z.number().int(),
              status: storeJoinRequestStatusSchema,
              categoryId: z.number().int(),
              name: z.string(),
              phone: z.string(),
              email: z.string().nullable(),
              addressText: z.string().nullable(),
              ownerName: z.string().nullable(),
              ownerPhone: z.string(),
              hasDefaultPassword: z.boolean(),
              reviewedByAdminId: z.number().int().nullable(),
              reviewedAt: nullableIsoDateTimeSchema,
              createdStoreId: z.number().int().nullable(),
              updatedAt: isoDateTimeSchema,
            })
            .strict(),
          store: adminStoreRowSchema,
          ownerUser: adminOwnerUserSchema,
          emailSent: z.boolean(),
        })
        .strict(),
    },
  ],
  "POST /api/v1/admin/store-join-requests/{id}/reject": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          request: z
            .object({
              id: z.number().int(),
              status: storeJoinRequestStatusSchema,
              name: z.string(),
              email: z.string().nullable(),
              ownerPhone: z.string(),
              rejectionReason: z.string().nullable(),
              reviewedByAdminId: z.number().int().nullable(),
              reviewedAt: nullableIsoDateTimeSchema,
              updatedAt: isoDateTimeSchema,
            })
            .strict(),
          emailSent: z.boolean(),
        })
        .strict(),
    },
  ],
  "POST /api/v1/admin/stores/{id}/reset-password": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: resetPasswordResultSchema,
    },
  ],
  "POST /api/v1/admin/shipping-companies/{id}/reset-password": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: resetPasswordResultSchema,
    },
  ],
  "POST /api/v1/admin/drivers/{id}/reset-password": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: resetPasswordResultSchema,
    },
  ],
  "PATCH /api/v1/admin/stores/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ store: adminStoreRowSchema }).strict(),
    },
  ],
  "POST /api/v1/admin/stores/{id}/cover": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ store: adminStoreRowSchema }).strict(),
    },
  ],
  "DELETE /api/v1/admin/stores/{id}/cover": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ store: adminStoreRowSchema }).strict(),
    },
  ],
  "PATCH /api/v1/admin/products/{id}/commission": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ product: adminProductRowSchema }).strict(),
    },
  ],
  "POST /api/v1/admin/orders/{id}/reassign-driver": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ order: fullParentOrderRowSchema }).strict(),
    },
  ],
  "GET /api/v1/admin/stops/overdue": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          stops: z.array(
            z
              .object({
                stopId: z.number().int(),
                stopCode: z.string(),
                parentOrderId: z.number().int(),
                orderNumber: z.string(),
                areaName: z.string(),
                storeId: z.number().int(),
                storeName: z.string(),
                storePhone: z.string(),
                categoryName: z.string(),
                subtotalPiasters: z.number().int(),
                replacementAttempt: z.number().int(),
                maxReplacementAttempts: z.number().int(),
                storeViewedAt: nullableIsoDateTimeSchema,
                slaDeadlineAt: isoDateTimeSchema,
                adminSlaNotifiedAt: nullableIsoDateTimeSchema,
                createdAt: isoDateTimeSchema,
                minutesWaited: z.number().int(),
                minutesOverdue: z.number().int(),
              })
              .strict(),
          ),
          total: z.number().int(),
          limit: z.number().int(),
          offset: z.number().int(),
        })
        .strict(),
    },
  ],
  "POST /api/v1/admin/stops/{stopId}/reassign-store": [
    {
      name: "200 OK (Replaced)",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          order: fullParentOrderRowSchema,
          replaced: z.boolean(),
          replacement: z
            .object({
              newStopId: z.number().int(),
              storeId: z.number().int(),
              storeName: z.string(),
              stopCode: z.string(),
              slaDeadlineAt: isoDateTimeSchema,
            })
            .strict()
            .nullable(),
          orderCancelled: z.boolean(),
        })
        .strict(),
      body: {
        order: {
          ...SAMPLE_FULL_ORDER,
          status: "awaiting_stores",
        },
        replaced: true,
        replacement: {
          newStopId: 89,
          storeId: 2,
          storeName: "سوبر ماركت الأمل",
          stopCode: "EZ-482910-2",
          slaDeadlineAt: "2026-12-27T14:15:00.000Z",
        },
        orderCancelled: false,
      },
    },
    {
      name: "200 OK (No Replacement - Order Cancelled)",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          order: fullParentOrderRowSchema,
          replaced: z.boolean(),
          replacement: z
            .object({
              newStopId: z.number().int(),
              storeId: z.number().int(),
              storeName: z.string(),
              stopCode: z.string(),
              slaDeadlineAt: isoDateTimeSchema,
            })
            .strict()
            .nullable(),
          orderCancelled: z.boolean(),
        })
        .strict(),
      body: {
        order: {
          ...SAMPLE_FULL_ORDER,
          status: "cancelled",
          stopsCount: 0,
          subtotalPiasters: 0,
          baseDeliveryFeePiasters: 0,
          extraStopsFeePiasters: 0,
          totalCustomerDuePiasters: 0,
          totalDriverPayStoresPiasters: 0,
          totalPlatformCommissionPiasters: 0,
          cancelledAt: "2026-12-27T14:10:00.000Z",
          cancelReason: MESSAGES.admin.defaultStoreReassignReason,
        },
        replaced: false,
        replacement: null,
        orderCancelled: true,
      },
    },
  ],
  "POST /api/v1/admin/stops/{stopId}/emergency-cancel": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ order: fullParentOrderRowSchema }).strict(),
    },
  ],
  "GET /api/v1/admin/commission/claims": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          claims: z.array(adminClaimWithCompanySchema),
          total: z.number().int(),
          limit: z.number().int(),
          offset: z.number().int(),
        })
        .strict(),
    },
  ],
  "GET /api/v1/admin/commission/claims/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          claim: adminClaimWithCompanySchema,
          entries: z.array(
            z
              .object({
                id: z.number().int(),
                parentOrderId: z.number().int().nullable(),
                orderNumber: z.string().nullable(),
                entryType: ledgerEntryTypeSchema,
                amountPiasters: z.number().int(),
                createdAt: isoDateTimeSchema,
              })
              .strict(),
          ),
        })
        .strict(),
    },
  ],
  "PATCH /api/v1/admin/commission/claims/{id}/accept": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ claim: commissionClaimSchema }).strict(),
    },
  ],
  "PATCH /api/v1/admin/commission/claims/{id}/reject": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ claim: commissionClaimSchema }).strict(),
    },
  ],
  "GET /api/v1/admin/stores/reliability": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          days: z.number().int(),
          minLostStops: z.number().int(),
          minRatioPercent: z.number(),
          stores: z.array(
            z
              .object({
                storeId: z.number().int(),
                storeName: z.string(),
                storePhone: z.string(),
                categoryId: z.number().int(),
                categoryName: z.string(),
                receivedStops: z.number().int(),
                lostStops: z.number().int(),
                lostRatioPercent: z.number(),
                flagged: z.boolean(),
                lastNotifiedAt: nullableIsoDateTimeSchema,
              })
              .strict(),
          ),
        })
        .strict(),
    },
  ],
  "GET /api/v1/admin/commission/overview": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          overview: z
            .object({
              period: z.object({ from: isoDateTimeSchema, to: isoDateTimeSchema }).strict(),
              companies: z.array(
                z
                  .object({
                    companyId: z.number().int(),
                    companyName: z.string().nullable(),
                    outstandingPiasters: z.number().int(),
                    outstandingEntryCount: z.number().int(),
                    oldestOpenWeekStart: nullableIsoDateTimeSchema,
                    oldestOpenWeekAgeWeeks: z.number().int().nullable(),
                    pendingClaimPiasters: z.number().int(),
                    pendingClaimCount: z.number().int(),
                    acceptedInRangePiasters: z.number().int(),
                    acceptedInRangeCount: z.number().int(),
                  })
                  .strict(),
              ),
              totals: z
                .object({
                  outstandingPiasters: z.number().int(),
                  pendingClaimPiasters: z.number().int(),
                  acceptedInRangePiasters: z.number().int(),
                  unattributedOutstandingPiasters: z.number().int(),
                  unattributedEntryCount: z.number().int(),
                })
                .strict(),
            })
            .strict(),
        })
        .strict(),
    },
  ],
  "GET /api/v1/admin/issues": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ issues: z.array(adminOrderIssueRowSchema) }).strict(),
    },
  ],
  "GET /api/v1/admin/returns": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ returns: z.array(returnedStopItemSchema) }).strict(),
    },
  ],
  "POST /api/v1/admin/shipping-companies": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z
        .object({
          company: z
            .object({
              id: z.number().int(),
              name: z.string(),
              companyName: z.string().nullable(),
              phone: z.string().nullable(),
              hasDefaultPassword: z.boolean(),
              city: z.string().nullable(),
              addressText: z.string().nullable(),
              lat: z.number().nullable(),
              lng: z.number().nullable(),
            })
            .strict(),
        })
        .strict(),
    },
  ],
  "GET /api/v1/admin/shipping-companies": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          companies: z.array(
            z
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
                driversCount: z.number().int(),
              })
              .strict(),
          ),
        })
        .strict(),
    },
  ],
  "GET /api/v1/admin/orders": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          orders: z.array(
            z
              .object({
                id: z.number().int(),
                orderNumber: z.string(),
                status: parentOrderStatusSchema,
                createdAt: isoDateTimeSchema,
                storesCount: z.number().int(),
                customerTotalPiasters: z.number().int(),
                commissionPiasters: z.number().int(),
                deliveredAt: nullableIsoDateTimeSchema,
                cancelledAt: nullableIsoDateTimeSchema,
                driverId: z.number().int().nullable(),
                driverName: z.string().nullable(),
                companyId: z.number().int().nullable(),
                companyName: z.string().nullable(),
                areaName: z.string(),
              })
              .strict(),
          ),
          total: z.number().int(),
          limit: z.number().int(),
          offset: z.number().int(),
        })
        .strict(),
    },
  ],
  "PATCH /api/v1/admin/issues/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ issue: adminOrderIssueRowSchema }).strict(),
    },
  ],
  "PATCH /api/v1/admin/customers/{id}/ban": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          customer: z
            .object({
              id: z.number().int(),
              phone: z.string().nullable(),
              isBanned: z.boolean(),
              isCodBlocked: z.boolean(),
              failedCodCount: z.number().int(),
              unpaidDebtPiasters: z.number().int(),
            })
            .strict(),
        })
        .strict(),
    },
  ],
  "PATCH /api/v1/admin/customers/{id}/cod-block": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          customer: z
            .object({
              id: z.number().int(),
              isCodBlocked: z.boolean(),
            })
            .strict(),
        })
        .strict(),
    },
  ],
};
