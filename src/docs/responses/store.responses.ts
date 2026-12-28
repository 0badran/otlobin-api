import { z } from "zod";
import {
  discountTypeSchema,
  isoDateTimeSchema,
  manualStoreOverrideSchema,
  masterProductSourceSchema,
  masterProductStatusSchema,
  nullableIsoDateTimeSchema,
  parentOrderStatusSchema,
  stopStatusSchema,
  storeJoinRequestStatusSchema,
  substitutionPreferenceSchema,
  unitTypeSchema,
} from "./shared.responses.ts";
import type { EndpointResponsesMap } from "./types.ts";

export const storeWorkingHourSchema = z
  .object({
    id: z.number().int(),
    storeId: z.number().int(),
    dayOfWeek: z.number().int(),
    openTime: z.string(),
    closeTime: z.string(),
    isClosedDay: z.boolean(),
  })
  .strict();

export const storeSubCategorySchema = z
  .object({
    id: z.number().int(),
    storeId: z.number().int(),
    name: z.string(),
    sortOrder: z.number().int(),
    isActive: z.boolean(),
  })
  .strict();

export const storeSafeBaseSchema = z
  .object({
    id: z.number().int(),
    categoryId: z.number().int(),
    name: z.string(),
    logoUrl: z.string().nullable(),
    coverUrl: z.string().nullable(),
    phone: z.string(),
    email: z.string().nullable(),
    addressText: z.string().nullable(),
    lat: z.number(),
    lng: z.number(),
    manualOverride: manualStoreOverrideSchema,
    isApproved: z.boolean(),
    rejectedCount: z.number().int(),
    timeoutCount: z.number().int(),
    emergencyCancelCount: z.number().int(),
    ratingAvg: z.number(),
    ratingCount: z.number().int(),
    reliabilityNotifiedAt: nullableIsoDateTimeSchema,
    createdAt: isoDateTimeSchema,
    updatedAt: isoDateTimeSchema,
  })
  .strict();

export const productVariantRowSchema = z
  .object({
    id: z.number().int(),
    productId: z.number().int(),
    masterVariantId: z.number().int().nullable(),
    label: z.string(),
    unitType: unitTypeSchema,
    pricePiasters: z.number().int(),
    discountType: discountTypeSchema,
    discountValue: z.number().int(),
    discountEndsAt: nullableIsoDateTimeSchema,
    isAvailable: z.boolean(),
    isArchived: z.boolean(),
    sortOrder: z.number().int(),
  })
  .strict();

export const productImageRowSchema = z
  .object({
    id: z.number().int(),
    productId: z.number().int(),
    imageUrl: z.string(),
    sortOrder: z.number().int(),
  })
  .strict();

export const storeSafeProductSchema = z
  .object({
    id: z.number().int(),
    storeId: z.number().int(),
    subCategoryId: z.number().int().nullable(),
    masterProductId: z.number().int().nullable(),
    name: z.string(),
    description: z.string().nullable(),
    unitType: unitTypeSchema,
    barcode: z.string().nullable(),
    isAvailable: z.boolean(),
    isArchived: z.boolean(),
    isFeatured: z.boolean(),
    featuredSortOrder: z.number().int(),
    featuredLabel: z.string().nullable(),
    archivedAt: nullableIsoDateTimeSchema,
    maxQtyPerOrder: z.number().int().nullable(),
    createdAt: isoDateTimeSchema,
    updatedAt: isoDateTimeSchema,
  })
  .strict();

const fullProductRowSchema = storeSafeProductSchema
  .extend({
    commissionBpsOverride: z.number().int().nullable(),
  })
  .strict();

export const masterProductRowSchema = z
  .object({
    id: z.number().int(),
    categoryId: z.number().int(),
    barcode: z.string().nullable(),
    name: z.string(),
    brand: z.string().nullable(),
    description: z.string().nullable(),
    unitType: unitTypeSchema,
    imageUrl: z.string().nullable(),
    source: masterProductSourceSchema,
    status: masterProductStatusSchema,
    submittedByStoreId: z.number().int().nullable(),
    rejectionReason: z.string().nullable(),
    rejectedByUserId: z.number().int().nullable(),
    rejectedAt: nullableIsoDateTimeSchema,
    createdAt: isoDateTimeSchema,
    updatedAt: isoDateTimeSchema,
  })
  .strict();

export const masterProductVariantRowSchema = z
  .object({
    id: z.number().int(),
    masterProductId: z.number().int(),
    label: z.string(),
    unitType: unitTypeSchema,
    sortOrder: z.number().int(),
  })
  .strict();

const categoryWarningSchema = z
  .object({
    code: z.literal("CATEGORY_MISMATCH"),
    message: z.string(),
    masterCategoryId: z.number().int(),
    storeCategoryId: z.number().int(),
  })
  .strict();

const suggestedSubCategorySchema = z
  .object({
    id: z.number().int(),
    name: z.string(),
  })
  .strict();

export const returnedStopItemSchema = z
  .object({
    stopId: z.number().int(),
    stopCode: z.string(),
    orderId: z.number().int(),
    orderNumber: z.string(),
    store: z.object({ id: z.number().int(), name: z.string() }).strict(),
    driver: z
      .object({
        id: z.number().int(),
        name: z.string().nullable(),
        phone: z.string().nullable(),
      })
      .strict()
      .nullable(),
    status: stopStatusSchema,
    reason: z.string().nullable(),
    returnedAt: nullableIsoDateTimeSchema,
    returnedAmountPiasters: z.number().int(),
  })
  .strict();

export const storeSafeOrderSchema = z
  .object({
    id: z.number().int(),
    orderNumber: z.string(),
    status: parentOrderStatusSchema,
    substitutionPreference: substitutionPreferenceSchema,
    driverId: z.number().int().nullable(),
    selfCancelLockedAt: nullableIsoDateTimeSchema,
    estimatedDeliveryAt: nullableIsoDateTimeSchema,
    deliveredAt: nullableIsoDateTimeSchema,
    cancelledAt: nullableIsoDateTimeSchema,
    cancelReason: z.string().nullable(),
    createdAt: isoDateTimeSchema,
    updatedAt: isoDateTimeSchema,
  })
  .strict();

export const storeSafeStopBaseSchema = z
  .object({
    id: z.number().int(),
    parentOrderId: z.number().int(),
    storeId: z.number().int(),
    stopCode: z.string(),
    status: stopStatusSchema,
    customerResolutionPending: z.boolean(),
    originalSubtotalPiasters: z.number().int(),
    subtotalPiasters: z.number().int(),
    driverPayStorePiasters: z.number().int(),
    storeViewedAt: nullableIsoDateTimeSchema,
    slaDeadlineAt: isoDateTimeSchema,
  })
  .strict();

export const storeStopItemSchema = z
  .object({
    id: z.number().int(),
    orderStopId: z.number().int(),
    productId: z.number().int().nullable(),
    variantId: z.number().int().nullable(),
    productNameSnapshot: z.string(),
    variantLabelSnapshot: z.string(),
    unitTypeSnapshot: unitTypeSchema,
    quantity: z.number().int(),
    unitPricePiasters: z.number().int(),
    finalUnitPricePiasters: z.number().int(),
    totalPricePiasters: z.number().int(),
    isRemovedByStore: z.boolean(),
    isSubstituted: z.boolean(),
  })
  .strict();

const SAMPLE_STORE_SAFE = {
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
  rejectedCount: 0,
  timeoutCount: 0,
  emergencyCancelCount: 0,
  ratingAvg: 4.8,
  ratingCount: 34,
  reliabilityNotifiedAt: null,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-26T10:00:00.000Z",
};

const SAMPLE_WORKING_HOURS = [
  { id: 1, storeId: 1, dayOfWeek: 0, openTime: "08:00", closeTime: "23:59", isClosedDay: false },
];

const SAMPLE_PRODUCT_SAFE = {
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
  isFeatured: false,
  featuredSortOrder: 0,
  featuredLabel: null,
  archivedAt: null,
  maxQtyPerOrder: 6,
  createdAt: "2026-12-10T10:00:00.000Z",
  updatedAt: "2026-12-26T10:00:00.000Z",
};

const SAMPLE_VARIANT = {
  id: 20,
  productId: 10,
  masterVariantId: 3,
  label: "عبوة 1 لتر",
  unitType: "pack",
  pricePiasters: 5000,
  discountType: "percentage",
  discountValue: 10,
  discountEndsAt: "2026-12-31T21:59:59.000Z",
  isAvailable: true,
  isArchived: false,
  sortOrder: 0,
};

const SAMPLE_IMAGE = {
  id: 30,
  productId: 10,
  imageUrl: "/uploads/products/milk-1l.webp",
  sortOrder: 0,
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

const SAMPLE_MASTER_VARIANT = {
  id: 3,
  masterProductId: 5,
  label: "عبوة 1 لتر",
  unitType: "pack",
  sortOrder: 0,
};

const STORE_SAFE_ORDER_EXAMPLE = {
  id: 42,
  orderNumber: "OI-482910",
  status: "ready_for_driver",
  substitutionPreference: "refund",
  driverId: 17,
  selfCancelLockedAt: "2026-12-26T20:02:00.000Z",
  estimatedDeliveryAt: null,
  deliveredAt: null,
  cancelledAt: null,
  cancelReason: null,
  createdAt: "2026-12-26T20:00:00.000Z",
  updatedAt: "2026-12-26T20:02:00.000Z",
};

const STORE_SAFE_STOP_EXAMPLE = {
  id: 88,
  parentOrderId: 42,
  storeId: 1,
  stopCode: "OI-482910-1",
  status: "awaiting_store",
  customerResolutionPending: false,
  originalSubtotalPiasters: 9000,
  subtotalPiasters: 9000,
  driverPayStorePiasters: 8100,
  storeViewedAt: "2026-12-26T20:00:30.000Z",
  slaDeadlineAt: "2026-12-26T20:05:00.000Z",
};

const STORE_STOP_ITEMS_EXAMPLE = [
  {
    id: 101,
    orderStopId: 88,
    productId: 10,
    variantId: 20,
    productNameSnapshot: "لبن جهينة كامل الدسم 1 لتر",
    variantLabelSnapshot: "عبوة 1 لتر",
    unitTypeSnapshot: "pack",
    quantity: 2,
    unitPricePiasters: 4500,
    finalUnitPricePiasters: 4500,
    totalPricePiasters: 9000,
    isRemovedByStore: false,
    isSubstituted: false,
  },
];

export const storeResponses: EndpointResponsesMap = {
  "POST /api/v1/store/join-requests": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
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
              lat: z.number(),
              lng: z.number(),
              ownerName: z.string().nullable(),
              ownerPhone: z.string(),
              hasDefaultPassword: z.boolean(),
              notes: z.string().nullable(),
              createdAt: isoDateTimeSchema,
            })
            .strict(),
        })
        .strict(),
      body: {
        request: {
          id: 7,
          status: "pending",
          categoryId: 1,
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
          createdAt: "2026-12-27T12:00:00.000Z",
        },
      },
    },
  ],
  "GET /api/v1/store/me": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          store: storeSafeBaseSchema.extend({ isCurrentlyOpen: z.boolean() }),
          workingHours: z.array(storeWorkingHourSchema),
          hasDefaultPassword: z.boolean(),
        })
        .strict(),
      body: {
        store: { ...SAMPLE_STORE_SAFE, isCurrentlyOpen: true },
        workingHours: SAMPLE_WORKING_HOURS,
        hasDefaultPassword: false,
      },
    },
  ],
  "PATCH /api/v1/store/me/password": [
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
        message: "Password changed successfully.",
        requiresRelogin: false,
        hasDefaultPassword: false,
      },
    },
  ],
  "PATCH /api/v1/store/status": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ store: storeSafeBaseSchema }).strict(),
      body: {
        store: { ...SAMPLE_STORE_SAFE, manualOverride: "force_closed" },
      },
    },
  ],
  "PUT /api/v1/store/working-hours": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ workingHours: z.array(storeWorkingHourSchema) }).strict(),
      body: { workingHours: SAMPLE_WORKING_HOURS },
    },
  ],
  "GET /api/v1/store/sub-categories": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ subCategories: z.array(storeSubCategorySchema) }).strict(),
      body: {
        subCategories: [{ id: 1, storeId: 1, name: "الألبان والأجبان", sortOrder: 1, isActive: true }],
      },
    },
  ],
  "POST /api/v1/store/sub-categories": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z.object({ subCategory: storeSubCategorySchema }).strict(),
      body: {
        subCategory: { id: 1, storeId: 1, name: "الألبان والأجبان", sortOrder: 1, isActive: true },
      },
    },
  ],
  "PATCH /api/v1/store/sub-categories/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ subCategory: storeSubCategorySchema }).strict(),
      body: {
        subCategory: { id: 1, storeId: 1, name: "مشروبات باردة", sortOrder: 2, isActive: true },
      },
    },
  ],
  "DELETE /api/v1/store/sub-categories/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ deleted: z.literal(true), subCategoryId: z.number().int() }).strict(),
      body: { deleted: true, subCategoryId: 1 },
    },
  ],
  "GET /api/v1/store/catalog/barcode/{barcode}": [
    {
      name: "200 OK (Store Existing)",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          source: z.literal("store_existing"),
          product: fullProductRowSchema,
          variants: z.array(productVariantRowSchema),
        })
        .strict(),
      body: {
        source: "store_existing",
        product: { ...SAMPLE_PRODUCT_SAFE, commissionBpsOverride: null },
        variants: [SAMPLE_VARIANT],
      },
    },
    {
      name: "200 OK (Master Catalog)",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          source: z.literal("master_catalog"),
          masterProduct: masterProductRowSchema,
          variants: z.array(masterProductVariantRowSchema),
          canLink: z.boolean(),
          categoryWarning: categoryWarningSchema.nullable(),
        })
        .strict(),
      body: {
        source: "master_catalog",
        masterProduct: SAMPLE_MASTER_PRODUCT,
        variants: [SAMPLE_MASTER_VARIANT],
        canLink: true,
        categoryWarning: null,
      },
    },
    {
      name: "200 OK (Open Food Facts Draft)",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          source: z.literal("open_food_facts"),
          masterProduct: masterProductRowSchema,
          suggestedVariantLabel: z.string(),
          categoryLabel: z.string().nullable(),
          suggestedSubCategoryId: z.number().int().nullable(),
          suggestedSubCategory: suggestedSubCategorySchema.nullable(),
          canLink: z.literal(false),
          categoryWarning: z.null(),
        })
        .strict(),
      body: {
        source: "open_food_facts",
        masterProduct: {
          ...SAMPLE_MASTER_PRODUCT,
          source: "open_food_facts",
          status: "pending_review",
          submittedByStoreId: 1,
        },
        suggestedVariantLabel: "1 لتر",
        categoryLabel: "الألبان",
        suggestedSubCategoryId: 1,
        suggestedSubCategory: { id: 1, name: "الألبان والأجبان" },
        canLink: false,
        categoryWarning: null,
      },
    },
    {
      name: "200 OK (Not Found — Partial Match)",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          source: z.literal("not_found"),
          barcode: z.string(),
          message: z.string(),
          partialMatch: z
            .object({
              imageUrl: z.string().nullable(),
              description: z.string().nullable(),
              categoryLabel: z.string().nullable(),
              suggestedSubCategoryId: z.number().int().nullable(),
              suggestedSubCategory: suggestedSubCategorySchema.nullable(),
              brand: z.string().nullable(),
              suggestedVariantLabel: z.string().nullable(),
            })
            .strict(),
        })
        .strict(),
      body: {
        source: "not_found",
        barcode: "6221000000099",
        message: "Barcode found without an Arabic product name; proceed with custom product creation",
        partialMatch: {
          imageUrl: "/uploads/products/off-6221000000099.webp",
          description: null,
          categoryLabel: "أجبان",
          suggestedSubCategoryId: 1,
          suggestedSubCategory: { id: 1, name: "الألبان والأجبان" },
          brand: "مراعي",
          suggestedVariantLabel: "250 جم",
        },
      },
    },
    {
      name: "200 OK (Not Found)",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          source: z.literal("not_found"),
          barcode: z.string(),
          message: z.string(),
        })
        .strict(),
      body: {
        source: "not_found",
        barcode: "6221000000999",
        message: "Barcode not found; proceed with custom product creation",
      },
    },
  ],
  "GET /api/v1/store/catalog/master": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          items: z.array(
            masterProductRowSchema.extend({
              variants: z.array(masterProductVariantRowSchema),
            }),
          ),
        })
        .strict(),
      body: {
        items: [
          {
            ...SAMPLE_MASTER_PRODUCT,
            variants: [SAMPLE_MASTER_VARIANT],
          },
        ],
      },
    },
  ],
  "GET /api/v1/store/products": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          products: z.array(
            storeSafeProductSchema.extend({
              variants: z.array(productVariantRowSchema),
              images: z.array(productImageRowSchema),
            }),
          ),
        })
        .strict(),
      body: {
        products: [
          {
            ...SAMPLE_PRODUCT_SAFE,
            variants: [SAMPLE_VARIANT],
            images: [SAMPLE_IMAGE],
          },
        ],
      },
    },
  ],
  "GET /api/v1/store/products/archived": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          products: z.array(
            storeSafeProductSchema.extend({
              variants: z.array(productVariantRowSchema),
              images: z.array(productImageRowSchema),
            }),
          ),
        })
        .strict(),
      body: {
        products: [
          {
            ...SAMPLE_PRODUCT_SAFE,
            isArchived: true,
            isAvailable: false,
            archivedAt: "2026-12-26T12:00:00.000Z",
            variants: [SAMPLE_VARIANT],
            images: [SAMPLE_IMAGE],
          },
        ],
      },
    },
  ],
  "POST /api/v1/store/products": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z
        .object({
          product: storeSafeProductSchema,
          variants: z.array(productVariantRowSchema),
          categoryWarning: categoryWarningSchema.nullable(),
        })
        .strict(),
      body: {
        product: SAMPLE_PRODUCT_SAFE,
        variants: [SAMPLE_VARIANT],
        categoryWarning: null,
      },
    },
  ],
  "POST /api/v1/store/products/{id}/images": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z.object({ images: z.array(productImageRowSchema) }).strict(),
      body: { images: [SAMPLE_IMAGE] },
    },
  ],
  "PATCH /api/v1/store/products/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ product: storeSafeProductSchema }).strict(),
      body: { product: { ...SAMPLE_PRODUCT_SAFE, description: "وصف محدث" } },
    },
  ],
  "PATCH /api/v1/store/products/{id}/availability": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ product: storeSafeProductSchema }).strict(),
      body: { product: { ...SAMPLE_PRODUCT_SAFE, isAvailable: false } },
    },
  ],
  "PATCH /api/v1/store/variants/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ variant: productVariantRowSchema }).strict(),
      body: { variant: { ...SAMPLE_VARIANT, pricePiasters: 5200 } },
    },
  ],
  "POST /api/v1/store/products/{id}/restore": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ product: storeSafeProductSchema }).strict(),
      body: { product: { ...SAMPLE_PRODUCT_SAFE, isArchived: false, isAvailable: false } },
    },
  ],
  "DELETE /api/v1/store/products/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ message: z.string(), archivedAt: nullableIsoDateTimeSchema }).strict(),
      body: { message: "Product archived", archivedAt: "2026-12-27T12:00:00.000Z" },
    },
  ],
  "GET /api/v1/store/stops": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          stops: z.array(
            storeSafeStopBaseSchema.extend({
              orderNumber: z.string(),
              parentStatus: parentOrderStatusSchema,
              items: z.array(storeStopItemSchema),
              driverStatus: z.object({ assigned: z.boolean() }).strict(),
            }),
          ),
        })
        .strict(),
      body: {
        stops: [
          {
            ...STORE_SAFE_STOP_EXAMPLE,
            orderNumber: "OI-482910",
            parentStatus: "awaiting_stores",
            items: STORE_STOP_ITEMS_EXAMPLE,
            driverStatus: { assigned: false },
          },
        ],
      },
    },
  ],
  "GET /api/v1/store/stops/{stopId}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          stop: storeSafeStopBaseSchema.extend({
            parentOrder: storeSafeOrderSchema,
            items: z.array(storeStopItemSchema),
          }),
        })
        .strict(),
      body: {
        stop: {
          ...STORE_SAFE_STOP_EXAMPLE,
          parentOrder: { ...STORE_SAFE_ORDER_EXAMPLE, status: "awaiting_stores", driverId: null },
          items: STORE_STOP_ITEMS_EXAMPLE,
        },
      },
    },
  ],
  "POST /api/v1/store/stops/{stopId}/accept": [
    {
      name: "200 OK (Accepted)",
      status: 200,
      statusText: "OK",
      schema: z.object({ order: storeSafeOrderSchema }).strict(),
      body: {
        order: STORE_SAFE_ORDER_EXAMPLE,
      },
    },
    {
      name: "200 OK (Auto-Rejected >=50% Unavailable)",
      status: 200,
      statusText: "OK",
      schema: z.object({ order: storeSafeOrderSchema, rejected: z.literal(true) }).strict(),
      body: {
        order: { ...STORE_SAFE_ORDER_EXAMPLE, status: "awaiting_stores", driverId: null },
        rejected: true,
      },
    },
  ],
  "POST /api/v1/store/stops/{stopId}/report-shortage": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ order: storeSafeOrderSchema }).strict(),
      body: {
        order: STORE_SAFE_ORDER_EXAMPLE,
      },
    },
  ],
  "POST /api/v1/store/stops/{stopId}/reject": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ order: storeSafeOrderSchema, replaced: z.boolean() }).strict(),
      body: {
        order: { ...STORE_SAFE_ORDER_EXAMPLE, status: "awaiting_stores", driverId: null },
        replaced: true,
      },
    },
  ],
  "POST /api/v1/store/stops/{stopId}/emergency-cancel": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ order: storeSafeOrderSchema }).strict(),
      body: {
        order: {
          ...STORE_SAFE_ORDER_EXAMPLE,
          status: "cancelled",
          cancelledAt: "2026-12-26T20:03:00.000Z",
          cancelReason: "نفاد الكمية",
        },
      },
    },
  ],
  "POST /api/v1/store/stops/{stopId}/verify-pickup": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ order: storeSafeOrderSchema }).strict(),
      body: {
        order: { ...STORE_SAFE_ORDER_EXAMPLE, status: "out_for_delivery" },
      },
    },
  ],
  "POST /api/v1/store/stops/{stopId}/verify-return": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({ stopId: z.number().int(), updatedParent: storeSafeOrderSchema.nullable() })
        .strict(),
      body: {
        stopId: 88,
        updatedParent: { ...STORE_SAFE_ORDER_EXAMPLE, status: "returned" },
      },
    },
  ],
  "GET /api/v1/store/returns": [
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
  "GET /api/v1/store/stats": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          stats: z
            .object({
              completedStops: z.number().int(),
              grossSalesPiasters: z.number().int(),
              returnedStops: z.number().int(),
              rejectedCount: z.number().int(),
              timeoutCount: z.number().int(),
              emergencyCancelCount: z.number().int(),
              ratingAvg: z.number(),
              ratingCount: z.number().int(),
            })
            .strict(),
        })
        .strict(),
      body: {
        stats: {
          completedStops: 54,
          grossSalesPiasters: 620000,
          returnedStops: 2,
          rejectedCount: 1,
          timeoutCount: 0,
          emergencyCancelCount: 0,
          ratingAvg: 4.8,
          ratingCount: 34,
        },
      },
    },
  ],
};
