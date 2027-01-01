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
    },
  ],
  "PATCH /api/v1/store/status": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ store: storeSafeBaseSchema }).strict(),
    },
  ],
  "PUT /api/v1/store/working-hours": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ workingHours: z.array(storeWorkingHourSchema) }).strict(),
    },
  ],
  "GET /api/v1/store/sub-categories": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ subCategories: z.array(storeSubCategorySchema) }).strict(),
    },
  ],
  "POST /api/v1/store/sub-categories": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z.object({ subCategory: storeSubCategorySchema }).strict(),
    },
  ],
  "PATCH /api/v1/store/sub-categories/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ subCategory: storeSubCategorySchema }).strict(),
    },
  ],
  "DELETE /api/v1/store/sub-categories/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ deleted: z.literal(true), subCategoryId: z.number().int() }).strict(),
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
    },
  ],
  "POST /api/v1/store/products/{id}/images": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z.object({ images: z.array(productImageRowSchema) }).strict(),
    },
  ],
  "PATCH /api/v1/store/products/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ product: storeSafeProductSchema }).strict(),
    },
  ],
  "PATCH /api/v1/store/products/{id}/availability": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ product: storeSafeProductSchema }).strict(),
    },
  ],
  "PATCH /api/v1/store/variants/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ variant: productVariantRowSchema }).strict(),
    },
  ],
  "POST /api/v1/store/products/{id}/restore": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ product: storeSafeProductSchema }).strict(),
    },
  ],
  "DELETE /api/v1/store/products/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ message: z.string(), archivedAt: nullableIsoDateTimeSchema }).strict(),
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
    },
  ],
  "POST /api/v1/store/stops/{stopId}/accept": [
    {
      name: "200 OK (Accepted)",
      status: 200,
      statusText: "OK",
      schema: z.object({ order: storeSafeOrderSchema }).strict(),
    },
    {
      name: "200 OK (Auto-Rejected >=50% Unavailable)",
      status: 200,
      statusText: "OK",
      schema: z.object({ order: storeSafeOrderSchema, rejected: z.literal(true) }).strict(),
    },
  ],
  "POST /api/v1/store/stops/{stopId}/reject": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ order: storeSafeOrderSchema, replaced: z.boolean() }).strict(),
    },
  ],
  "POST /api/v1/store/stops/{stopId}/verify-pickup": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ order: storeSafeOrderSchema }).strict(),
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
    },
  ],
  "GET /api/v1/store/returns": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ returns: z.array(returnedStopItemSchema) }).strict(),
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
    },
  ],
};
