import { z } from "zod";
import { DEFAULT_ADMIN_ALERT_EMAIL_EVENTS } from "../../config/constants.ts";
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

const SAMPLE_SETTINGS = {
  id: 1,
  minOrderEnabled: true,
  minOrderAmountPiasters: 5000,
  maxOrderEnabled: false,
  maxOrderAmountPiasters: null,
  extraStoreFeePiasters: 1000,
  maxStoresPerOrder: 4,
  fallbackCommissionBps: 1000,
  storeSlaMinutes: 5,
  storeReplacementAttempts: 2,
  driverPickupNudgeMinutes: 20,
  geofenceSoftMeters: 200,
  geofenceHardMeters: 3000,
  autoBanFailedCodThreshold: 2,
  showDeliveryFeeBeforeCart: true,
  baseDeliveryMinutes: 25,
  extraStopDeliveryMinutes: 10,
  deliveryTimeBufferMinutes: 10,
  maxStoreDistanceKm: 15,
  archivedProductRetentionDays: 30,
  supportPhone: "01000000000",
  supportWhatsapp: "201000000000",
  supportEmail: "support@example.com",
  termsUrl: "https://example.com/terms",
  adminAlertEmails: ["ops@otlobin.eg"],
  adminAlertEmailEvents: [...DEFAULT_ADMIN_ALERT_EMAIL_EVENTS],
  updatedAt: "2026-12-27T10:00:00.000Z",
};

const SAMPLE_CATEGORY = {
  id: 1,
  slug: "supermarket",
  name: "سوبر ماركت",
  iconUrl: "/uploads/categories/supermarket.webp",
  defaultCommissionBps: 1000,
  allowMultiStop: true,
  sortOrder: 1,
  isActive: true,
  createdAt: "2026-12-01T10:00:00.000Z",
};

const SAMPLE_BANNER = {
  id: 1,
  imageUrl: "/uploads/banners/example-banner.webp",
  sortOrder: 0,
  isActive: true,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
};

const SAMPLE_ZONE = {
  id: 1,
  name: "مدينة نبروه",
  baseDeliveryFeePiasters: 1500,
  extraStoreFeePiastersOverride: null,
  isActive: true,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
};

const SAMPLE_AREA = {
  id: 1,
  deliveryZoneId: 1,
  name: "مدينة نبروه",
  lat: 31.095,
  lng: 31.3035,
  radiusMeters: 1500,
  boundaryCode: "nabroh_city",
  isActive: true,
  createdAt: "2026-12-01T10:00:00.000Z",
};

const SAMPLE_MASTER_PRODUCT = {
  id: 5,
  categoryId: 1,
  barcode: "6221000000001",
  name: "لبن جهينة كامل الدسم 1 لتر",
  brand: "جهينة",
  description: "حليب طبيعي كامل الدسم معبأ حرارياً",
  unitType: "pack",
  imageUrl: "/uploads/products/milk-1l.webp",
  source: "admin",
  status: "approved",
  submittedByStoreId: null,
  rejectionReason: null,
  rejectedByUserId: null,
  rejectedAt: null,
  createdAt: "2026-12-05T10:00:00.000Z",
  updatedAt: "2026-12-05T10:00:00.000Z",
};

const SAMPLE_ADMIN_STORE = {
  id: 1,
  categoryId: 1,
  name: "سوبر ماركت البركة",
  logoUrl: "/uploads/stores/al-baraka-logo.webp",
  coverUrl: "/uploads/stores/al-baraka-cover.webp",
  phone: "01055551111",
  email: "store@example.com",
  addressText: "نبروه - شارع الثورة",
  lat: 31.0942,
  lng: 31.3041,
  manualOverride: "auto",
  isApproved: true,
  commissionBpsOverride: null,
  rejectedCount: 0,
  timeoutCount: 0,
  emergencyCancelCount: 0,
  ratingAvg: 4.8,
  ratingCount: 34,
  reliabilityNotifiedAt: null,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-26T10:00:00.000Z",
};

const SAMPLE_ADMIN_PRODUCT = {
  id: 10,
  storeId: 1,
  subCategoryId: 1,
  masterProductId: 5,
  name: "لبن جهينة كامل الدسم 1 لتر",
  description: "حليب طبيعي كامل الدسم معبأ حرارياً",
  unitType: "pack",
  barcode: "6221000000001",
  isAvailable: true,
  isArchived: false,
  isFeatured: true,
  featuredSortOrder: 1,
  featuredLabel: "الأكثر مبيعاً",
  archivedAt: null,
  commissionBpsOverride: null,
  maxQtyPerOrder: 6,
  createdAt: "2026-12-10T10:00:00.000Z",
  updatedAt: "2026-12-26T10:00:00.000Z",
};

const SAMPLE_CLAIM_WITH_COMPANY = {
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
  companyName: "شركة النور للتوصيل",
  companyPhone: "01012345678",
};

const SAMPLE_ISSUE_ROW = {
  id: 4,
  parentOrderId: 42,
  orderStopId: 88,
  customerId: 9,
  issueType: "missing_item",
  description: "عبوة اللبن غير موجودة في الشنطة",
  photoUrl: "/uploads/issues/issue-4.webp",
  status: "open",
  adminReply: null,
  repliedAt: null,
  adminNote: null,
  resolvedByAdminId: null,
  createdAt: "2026-12-27T15:30:00.000Z",
  updatedAt: "2026-12-27T15:30:00.000Z",
};

const SAMPLE_FULL_ORDER = {
  id: 42,
  orderNumber: "OI-482910",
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
      body: { settings: SAMPLE_SETTINGS },
    },
  ],
  "PATCH /api/v1/admin/settings": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ settings: platformSettingsSchema }).strict(),
      body: { settings: SAMPLE_SETTINGS },
    },
  ],
  "GET /api/v1/admin/categories": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ categories: z.array(adminCategorySchema) }).strict(),
      body: { categories: [SAMPLE_CATEGORY] },
    },
  ],
  "POST /api/v1/admin/categories": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z.object({ category: adminCategorySchema }).strict(),
      body: { category: SAMPLE_CATEGORY },
    },
  ],
  "PATCH /api/v1/admin/categories/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ category: adminCategorySchema }).strict(),
      body: { category: SAMPLE_CATEGORY },
    },
  ],
  "GET /api/v1/admin/banners": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ banners: z.array(adminBannerSchema) }).strict(),
      body: { banners: [SAMPLE_BANNER] },
    },
  ],
  "POST /api/v1/admin/banners": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z.object({ banner: adminBannerSchema }).strict(),
      body: { banner: SAMPLE_BANNER },
    },
  ],
  "PATCH /api/v1/admin/banners/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ banner: adminBannerSchema }).strict(),
      body: { banner: { ...SAMPLE_BANNER, sortOrder: 2 } },
    },
  ],
  "POST /api/v1/admin/banners/{id}/image": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ banner: adminBannerSchema }).strict(),
      body: { banner: { ...SAMPLE_BANNER, imageUrl: "/uploads/banners/new-banner.webp" } },
    },
  ],
  "DELETE /api/v1/admin/banners/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: messageResponseSchema,
      body: { message: "Banner deleted" },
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
      body: { zones: [SAMPLE_ZONE], areas: [SAMPLE_AREA] },
    },
  ],
  "POST /api/v1/admin/delivery-zones": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z.object({ zone: deliveryZoneRowSchema }).strict(),
      body: { zone: SAMPLE_ZONE },
    },
  ],
  "PATCH /api/v1/admin/delivery-zones/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ zone: deliveryZoneRowSchema }).strict(),
      body: { zone: { ...SAMPLE_ZONE, baseDeliveryFeePiasters: 2000 } },
    },
  ],
  "POST /api/v1/admin/delivery-areas": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z.object({ area: deliveryAreaRowSchema }).strict(),
      body: { area: SAMPLE_AREA },
    },
  ],
  "PATCH /api/v1/admin/delivery-areas/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ area: deliveryAreaRowSchema }).strict(),
      body: { area: { ...SAMPLE_AREA, radiusMeters: 2000 } },
    },
  ],

  // --- Catalog (12, including the 5 previously undocumented routes) ---
  "GET /api/v1/admin/master-products": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ masterProducts: z.array(masterProductRowSchema) }).strict(),
      body: { masterProducts: [SAMPLE_MASTER_PRODUCT] },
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
      body: {
        count: 1,
        drafts: [
          {
            ...SAMPLE_MASTER_PRODUCT,
            source: "open_food_facts",
            status: "pending_review",
            submittedByStoreId: 1,
            storeName: "سوبر ماركت البركة",
          },
        ],
      },
    },
  ],
  "POST /api/v1/admin/master-products": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z.object({ masterProduct: masterProductRowSchema }).strict(),
      body: { masterProduct: SAMPLE_MASTER_PRODUCT },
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
      body: {
        masterProduct: SAMPLE_MASTER_PRODUCT,
        notifiedStoreId: 1,
        changes: [{ field: "name", from: "لبن جهينة", to: "لبن جهينة كامل الدسم 1 لتر" }],
      },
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
      body: {
        masterProduct: SAMPLE_MASTER_PRODUCT,
        changes: [{ field: "brand", from: null, to: "جهينة" }],
      },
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
      body: {
        masterProduct: {
          ...SAMPLE_MASTER_PRODUCT,
          status: "rejected",
          rejectionReason: "الاسم غير مكتمل أو مكرر",
          rejectedByUserId: 1,
          rejectedAt: "2026-12-27T12:00:00.000Z",
        },
        reason: "الاسم غير مكتمل أو مكرر",
        notifiedStoreId: 1,
      },
    },
  ],
  "DELETE /api/v1/admin/master-products/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ deleted: z.literal(true), masterProductId: z.number().int() }).strict(),
      body: { deleted: true, masterProductId: 5 },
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
      body: {
        merged: true,
        masterProduct: SAMPLE_MASTER_PRODUCT,
        movedProducts: 3,
        remappedVariants: 5,
        removedMasterProductId: 12,
      },
    },
  ],
  "POST /api/v1/admin/master-products/import": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z.object({ imported: z.number().int() }).strict(),
      body: { imported: 25 },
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
      body: {
        masterProduct: SAMPLE_MASTER_PRODUCT,
        variants: [
          { id: 3, masterProductId: 5, label: "عبوة 1 لتر", unitType: "pack", sortOrder: 0 },
        ],
        alreadyLinked: false,
      },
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
      body: {
        masterProduct: SAMPLE_MASTER_PRODUCT,
        alreadyLinked: true,
      },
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
      body: {
        products: [
          {
            productId: 10,
            name: "لبن جهينة كامل الدسم 1 لتر",
            storeId: 1,
            storeName: "سوبر ماركت البركة",
            isAvailable: true,
            isFeatured: true,
            featuredSortOrder: 1,
            featuredLabel: "الأكثر مبيعاً",
            imageUrl: "/uploads/products/milk-1l.webp",
            variantLabel: "عبوة 1 لتر",
            pricePiasters: 5000,
          },
        ],
      },
    },
  ],
  "PATCH /api/v1/admin/products/{id}/featured": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ product: adminProductRowSchema }).strict(),
      body: { product: SAMPLE_ADMIN_PRODUCT },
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
      body: {
        store: SAMPLE_ADMIN_STORE,
        ownerUser: {
          id: 2,
          phone: "01055551111",
          name: "أحمد محمد",
          hasDefaultPassword: true,
        },
      },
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
      body: {
        requests: [
          {
            id: 7,
            categoryId: 1,
            categoryName: "سوبر ماركت",
            name: "سوبر ماركت الأمل",
            phone: "01055553333",
            email: "owner@example.com",
            addressText: "نبروه - شارع البحر",
            lat: 31.095,
            lng: 31.3035,
            ownerName: "أحمد محمد",
            ownerPhone: "01055553333",
            hasDefaultPassword: true,
            notes: null,
            status: "pending",
            rejectionReason: null,
            reviewedByAdminId: null,
            reviewedAt: null,
            createdStoreId: null,
            createdAt: "2026-12-27T12:00:00.000Z",
            updatedAt: "2026-12-27T12:00:00.000Z",
          },
        ],
      },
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
      body: {
        request: {
          id: 7,
          status: "approved",
          categoryId: 1,
          name: "سوبر ماركت الأمل",
          phone: "01055553333",
          email: "owner@example.com",
          addressText: "نبروه - شارع البحر",
          ownerName: "أحمد محمد",
          ownerPhone: "01055553333",
          hasDefaultPassword: true,
          reviewedByAdminId: 1,
          reviewedAt: "2026-12-27T13:00:00.000Z",
          createdStoreId: 2,
          updatedAt: "2026-12-27T13:00:00.000Z",
        },
        store: { ...SAMPLE_ADMIN_STORE, id: 2, name: "سوبر ماركت الأمل" },
        ownerUser: {
          id: 22,
          phone: "01055553333",
          name: "أحمد محمد",
          hasDefaultPassword: true,
        },
        emailSent: true,
      },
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
      body: {
        request: {
          id: 7,
          status: "rejected",
          name: "سوبر ماركت الأمل",
          email: "owner@example.com",
          ownerPhone: "01055553333",
          rejectionReason: "بيانات الموقع غير مكتملة",
          reviewedByAdminId: 1,
          reviewedAt: "2026-12-27T13:00:00.000Z",
          updatedAt: "2026-12-27T13:00:00.000Z",
        },
        emailSent: true,
      },
    },
  ],
  "POST /api/v1/admin/stores/{id}/reset-password": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: resetPasswordResultSchema,
      body: {
        message: "Password reset to default (phone number).",
        userId: 2,
        role: "store_user",
        phone: "01055551111",
        hasDefaultPassword: true,
      },
    },
  ],
  "POST /api/v1/admin/shipping-companies/{id}/reset-password": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: resetPasswordResultSchema,
      body: {
        message: "Password reset to default (phone number).",
        userId: 5,
        role: "shipping_company",
        phone: "01012345678",
        hasDefaultPassword: true,
      },
    },
  ],
  "POST /api/v1/admin/drivers/{id}/reset-password": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: resetPasswordResultSchema,
      body: {
        message: "Password reset to default (phone number).",
        userId: 17,
        role: "driver",
        phone: "01098765432",
        hasDefaultPassword: true,
      },
    },
  ],
  "PATCH /api/v1/admin/stores/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ store: adminStoreRowSchema }).strict(),
      body: { store: { ...SAMPLE_ADMIN_STORE, commissionBpsOverride: 800 } },
    },
  ],
  "POST /api/v1/admin/stores/{id}/cover": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ store: adminStoreRowSchema }).strict(),
      body: { store: SAMPLE_ADMIN_STORE },
    },
  ],
  "DELETE /api/v1/admin/stores/{id}/cover": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ store: adminStoreRowSchema }).strict(),
      body: { store: { ...SAMPLE_ADMIN_STORE, coverUrl: null } },
    },
  ],
  "PATCH /api/v1/admin/products/{id}/commission": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ product: adminProductRowSchema }).strict(),
      body: { product: { ...SAMPLE_ADMIN_PRODUCT, commissionBpsOverride: 700 } },
    },
  ],
  "POST /api/v1/admin/orders/{id}/reassign-driver": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ order: fullParentOrderRowSchema }).strict(),
      body: { order: SAMPLE_FULL_ORDER },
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
      body: {
        stops: [
          {
            stopId: 88,
            stopCode: "OI-482910-1",
            parentOrderId: 42,
            orderNumber: "OI-20261227-1234",
            areaName: "نبروه",
            storeId: 1,
            storeName: "سوبر ماركت البركة",
            storePhone: "01055551111",
            categoryName: "سوبر ماركت",
            subtotalPiasters: 9000,
            replacementAttempt: 0,
            maxReplacementAttempts: 2,
            storeViewedAt: null,
            slaDeadlineAt: "2026-12-27T14:05:00.000Z",
            adminSlaNotifiedAt: "2026-12-27T14:05:10.000Z",
            createdAt: "2026-12-27T14:00:00.000Z",
            minutesWaited: 7,
            minutesOverdue: 2,
          },
        ],
        total: 1,
        limit: 50,
        offset: 0,
      },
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
          stopCode: "OI-482910-2",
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
          cancelReason: "تم تحويل المحطة من قِبل الإدارة لعدم رد المتجر",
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
      body: {
        order: {
          ...SAMPLE_FULL_ORDER,
          status: "cancelled",
          cancelledAt: "2026-12-27T14:20:00.000Z",
          cancelReason: "إلغاء طارئ من الإدارة",
        },
      },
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
      body: {
        claims: [SAMPLE_CLAIM_WITH_COMPANY],
        total: 1,
        limit: 20,
        offset: 0,
      },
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
      body: {
        claim: SAMPLE_CLAIM_WITH_COMPANY,
        entries: [
          {
            id: 201,
            parentOrderId: 42,
            orderNumber: null,
            entryType: "commission_accrued",
            amountPiasters: 900,
            createdAt: "2026-12-27T14:22:00.000Z",
          },
        ],
      },
    },
  ],
  "PATCH /api/v1/admin/commission/claims/{id}/accept": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ claim: commissionClaimSchema }).strict(),
      body: {
        claim: {
          id: 14,
          shippingCompanyId: 5,
          periodStart: "2026-12-21T22:00:00.000Z",
          periodEnd: "2026-12-28T22:00:00.000Z",
          amountPiasters: 12500,
          entryCount: 8,
          status: "accepted",
          referenceNote: "تحويل فودافون كاش رقم 123456",
          submittedAt: "2026-12-27T18:00:00.000Z",
          reviewedAt: "2026-12-27T19:00:00.000Z",
          rejectionReason: null,
        },
      },
    },
  ],
  "PATCH /api/v1/admin/commission/claims/{id}/reject": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ claim: commissionClaimSchema }).strict(),
      body: {
        claim: {
          id: 14,
          shippingCompanyId: 5,
          periodStart: "2026-12-21T22:00:00.000Z",
          periodEnd: "2026-12-28T22:00:00.000Z",
          amountPiasters: 12500,
          entryCount: 8,
          status: "rejected",
          referenceNote: "تحويل فودافون كاش رقم 123456",
          submittedAt: "2026-12-27T18:00:00.000Z",
          reviewedAt: "2026-12-27T19:00:00.000Z",
          rejectionReason: "المبلغ غير مطابق للتحويل",
        },
      },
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
      body: {
        days: 7,
        minLostStops: 3,
        minRatioPercent: 15,
        stores: [
          {
            storeId: 1,
            storeName: "سوبر ماركت البركة",
            storePhone: "01055551111",
            categoryId: 1,
            categoryName: "سوبر ماركت",
            receivedStops: 20,
            lostStops: 4,
            lostRatioPercent: 20,
            flagged: true,
            lastNotifiedAt: null,
          },
        ],
      },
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
      body: {
        overview: {
          period: {
            from: "2026-12-01T00:00:00.000Z",
            to: "2026-12-28T00:00:00.000Z",
          },
          companies: [
            {
              companyId: 5,
              companyName: "شركة النور للتوصيل",
              outstandingPiasters: 12500,
              outstandingEntryCount: 8,
              oldestOpenWeekStart: "2026-12-21T22:00:00.000Z",
              oldestOpenWeekAgeWeeks: 0,
              pendingClaimPiasters: 12500,
              pendingClaimCount: 1,
              acceptedInRangePiasters: 9400,
              acceptedInRangeCount: 1,
            },
          ],
          totals: {
            outstandingPiasters: 12500,
            pendingClaimPiasters: 12500,
            acceptedInRangePiasters: 9400,
            unattributedOutstandingPiasters: 0,
            unattributedEntryCount: 0,
          },
        },
      },
    },
  ],
  "GET /api/v1/admin/issues": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ issues: z.array(adminOrderIssueRowSchema) }).strict(),
      body: { issues: [SAMPLE_ISSUE_ROW] },
    },
  ],
  "GET /api/v1/admin/returns": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ returns: z.array(returnedStopItemSchema) }).strict(),
      body: {
        returns: [
          {
            stopId: 88,
            stopCode: "OI-482910-1",
            orderId: 42,
            orderNumber: "OI-482910",
            store: { id: 1, name: "سوبر ماركت البركة" },
            driver: { id: 17, name: "محمود السيد", phone: "01098765432" },
            status: "returned",
            reason: "customer_no_answer",
            returnedAt: "2026-12-27T16:30:00.000Z",
            returnedAmountPiasters: 8100,
          },
        ],
      },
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
      body: {
        company: {
          id: 5,
          name: "أحمد محمود",
          companyName: "شركة النور للتوصيل",
          phone: "01012345678",
          hasDefaultPassword: true,
          city: "نبروه",
          addressText: "شارع البحر - أمام موقف نبروه",
          lat: 31.095,
          lng: 31.3035,
        },
      },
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
      body: {
        companies: [
          {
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
            driversCount: 6,
          },
        ],
      },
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
      body: {
        orders: [
          {
            id: 42,
            orderNumber: "OI-482910",
            status: "driver_assigned",
            createdAt: "2026-12-27T14:00:00.000Z",
            storesCount: 1,
            customerTotalPiasters: 10500,
            commissionPiasters: 900,
            deliveredAt: null,
            cancelledAt: null,
            driverId: 17,
            driverName: "محمود السيد",
            companyId: 5,
            companyName: "شركة النور للتوصيل",
            areaName: "مدينة نبروه",
          },
        ],
        total: 1,
        limit: 20,
        offset: 0,
      },
    },
  ],
  "PATCH /api/v1/admin/issues/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ issue: adminOrderIssueRowSchema }).strict(),
      body: {
        issue: {
          ...SAMPLE_ISSUE_ROW,
          status: "resolved",
          adminReply: "تم التواصل مع المتجر وإعادة المبلغ لحسابك",
          repliedAt: "2026-12-27T18:00:00.000Z",
          adminNote: "تمت مراجعة المتجر",
          resolvedByAdminId: 1,
          updatedAt: "2026-12-27T18:00:00.000Z",
        },
      },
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
      body: {
        customer: {
          id: 9,
          phone: "01012345678",
          isBanned: true,
          isCodBlocked: true,
          failedCodCount: 2,
          unpaidDebtPiasters: 1500,
        },
      },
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
      body: {
        customer: {
          id: 9,
          isCodBlocked: true,
        },
      },
    },
  ],
};
