import { z } from "zod";
import {
  discountTypeSchema,
  headerDeliveryTimeSchema,
  isoDateTimeSchema,
  messageResponseSchema,
  nullableIsoDateTimeSchema,
  orderIssueStatusSchema,
  orderIssueTypeSchema,
  unitTypeSchema,
} from "./shared.responses.ts";
import type { EndpointResponsesMap } from "./types.ts";

const deliveryAreaSummaryItemSchema = z
  .object({
    id: z.number().int(),
    name: z.string(),
    zoneId: z.number().int(),
    zoneName: z.string(),
    baseDeliveryFeePiasters: z.number().int().optional(),
    extraStoreFeePiasters: z.number().int().optional(),
    description: z.string().optional(),
  })
  .strict();

const customerAddressSchema = z
  .object({
    id: z.number().int(),
    userId: z.number().int(),
    areaId: z.number().int(),
    label: z.string(),
    street: z.string(),
    building: z.string().nullable(),
    floor: z.string().nullable(),
    apartment: z.string().nullable(),
    landmark: z.string().nullable(),
    phone: z.string(),
    secondaryPhone: z.string().nullable(),
    lat: z.number(),
    lng: z.number(),
    isDefault: z.boolean(),
    createdAt: isoDateTimeSchema,
    areaName: z.string().nullable(),
    zoneId: z.number().int().nullable(),
    zoneName: z.string().nullable(),
    areaMatchType: z.enum(["direct", "nearest"]).nullable(),
    areaDistanceMeters: z.number().nullable(),
    isSupported: z.boolean(),
  })
  .strict();

const bannerItemSchema = z
  .object({
    id: z.number().int(),
    imageUrl: z.string(),
    sortOrder: z.number().int(),
  })
  .strict();

const categoryItemSchema = z
  .object({
    id: z.number().int(),
    slug: z.string(),
    name: z.string(),
    iconUrl: z.string().nullable(),
    allowMultiStop: z.boolean(),
    sortOrder: z.number().int(),
  })
  .strict();

const serviceCoverageSchema = z
  .object({
    supported: z.boolean(),
    region: z
      .object({
        code: z.string(),
        name: z.string(),
      })
      .strict()
      .nullable(),
    message: z.string().nullable(),
  })
  .strict();

const customerStoreListItemSchema = z
  .object({
    id: z.number().int(),
    name: z.string(),
    logoUrl: z.string().nullable(),
    coverUrl: z.string().nullable(),
    addressText: z.string().nullable(),
    categoryId: z.number().int(),
    categoryName: z.string(),
    isOpen: z.boolean(),
    closesAt: z.string().nullable(),
    opensAt: z.string().nullable(),
    opensInDays: z.number().int().nullable(),
    hasOffers: z.boolean(),
    maxDiscountPercent: z.number().nullable(),
    isNew: z.boolean(),
    ratingAvg: z.number(),
    ratingCount: z.number().int(),
    distanceMeters: z.number().nullable(),
  })
  .strict();

const featuredProductItemSchema = z
  .object({
    productId: z.number().int(),
    name: z.string(),
    featuredLabel: z.string().nullable(),
    storeId: z.number().int(),
    storeName: z.string(),
    categoryId: z.number().int(),
    imageUrl: z.string().nullable(),
    variantId: z.number().int().nullable(),
    variantLabel: z.string().nullable(),
    variantCount: z.number().int(),
    unitType: unitTypeSchema,
    pricePiasters: z.number().int().nullable(),
    startingPricePiasters: z.number().int().nullable(),
    discountType: discountTypeSchema.nullable(),
    discountValue: z.number().int().nullable(),
    discountEndsAt: nullableIsoDateTimeSchema,
    isOpen: z.boolean(),
  })
  .strict();

const customerVariantSchema = z
  .object({
    id: z.number().int(),
    label: z.string(),
    unitType: unitTypeSchema,
    pricePiasters: z.number().int().nullable(),
    finalPricePiasters: z.number().int().nullable(),
    discountType: discountTypeSchema.nullable(),
    discountValue: z.number().int().nullable(),
    discountEndsAt: nullableIsoDateTimeSchema,
    isAvailable: z.boolean(),
  })
  .strict();

const customerProductDetailSchema = z
  .object({
    id: z.number().int(),
    subCategoryId: z.number().int().nullable(),
    masterProductId: z.number().int().nullable(),
    name: z.string(),
    description: z.string().nullable(),
    unitType: unitTypeSchema,
    barcode: z.string().nullable(),
    isAvailable: z.boolean(),
    maxQtyPerOrder: z.number().int().nullable(),
    images: z.array(z.string()),
    variants: z.array(customerVariantSchema),
  })
  .strict();

const customerSubCategorySchema = z
  .object({
    id: z.number().int(),
    storeId: z.number().int(),
    name: z.string(),
    sortOrder: z.number().int(),
    isActive: z.boolean(),
  })
  .strict();

export const customerIssueSchema = z
  .object({
    id: z.number().int(),
    orderId: z.number().int(),
    orderNumber: z.string().nullable(),
    orderStopId: z.number().int().nullable(),
    issueType: orderIssueTypeSchema,
    description: z.string(),
    photoUrl: z.string().nullable(),
    status: orderIssueStatusSchema,
    adminReply: z.string().nullable(),
    repliedAt: nullableIsoDateTimeSchema,
    createdAt: isoDateTimeSchema,
    updatedAt: isoDateTimeSchema,
  })
  .strict();

const customerProfileSchema = z
  .object({
    id: z.number().int(),
    name: z.string(),
    email: z.string().nullable(),
    phone: z.string().nullable(),
    avatarUrl: z.string().nullable(),
    hasPassword: z.boolean(),
    createdAt: isoDateTimeSchema,
    unpaidDebtPiasters: z.number().int(),
    ordersCount: z.number().int(),
  })
  .strict();

export const customerResponses: EndpointResponsesMap = {
  "GET /api/v1/customer/delivery-areas": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          showDeliveryFeeBeforeCart: z.boolean(),
          areas: z.array(deliveryAreaSummaryItemSchema),
        })
        .strict(),
    },
  ],
  "GET /api/v1/customer/addresses": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ addresses: z.array(customerAddressSchema) }).strict(),
    },
  ],
  "POST /api/v1/customer/addresses": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z.object({ address: customerAddressSchema }).strict(),
    },
  ],
  "PATCH /api/v1/customer/addresses/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ address: customerAddressSchema }).strict(),
    },
  ],
  "DELETE /api/v1/customer/addresses/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: messageResponseSchema,
    },
  ],
  "GET /api/v1/customer/banners": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ banners: z.array(bannerItemSchema) }).strict(),
    },
  ],
  "GET /api/v1/customer/categories": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ categories: z.array(categoryItemSchema) }).strict(),
    },
  ],
  "GET /api/v1/customer/home": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          banners: z.array(bannerItemSchema),
          categories: z.array(categoryItemSchema),
          nearbyStores: z.array(customerStoreListItemSchema),
          featuredProducts: z.array(featuredProductItemSchema),
          deliveryTime: headerDeliveryTimeSchema,
          serviceCoverage: serviceCoverageSchema.nullable(),
        })
        .strict(),
    },
  ],
  "GET /api/v1/customer/stores": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ stores: z.array(customerStoreListItemSchema) }).strict(),
    },
  ],
  "GET /api/v1/customer/stores/{id}/products": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          store: z
            .object({
              id: z.number().int(),
              name: z.string(),
              logoUrl: z.string().nullable(),
              coverUrl: z.string().nullable(),
              isOpen: z.boolean(),
              closesAt: z.string().nullable(),
              opensAt: z.string().nullable(),
              opensInDays: z.number().int().nullable(),
              hasOffers: z.boolean(),
              maxDiscountPercent: z.number().nullable(),
              isNew: z.boolean(),
              ratingAvg: z.number(),
              ratingCount: z.number().int(),
              distanceMeters: z.number().nullable(),
            })
            .strict(),
          subCategories: z.array(customerSubCategorySchema),
          products: z.array(customerProductDetailSchema),
        })
        .strict(),
    },
  ],
  "GET /api/v1/customer/products/featured": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ products: z.array(featuredProductItemSchema) }).strict(),
    },
  ],
  "GET /api/v1/customer/products/search": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          results: z.array(
            z
              .object({
                productId: z.number().int(),
                name: z.string(),
                storeId: z.number().int(),
                storeName: z.string(),
                categoryId: z.number().int(),
                imageUrl: z.string().nullable(),
                variantLabel: z.string().nullable(),
                variantCount: z.number().int(),
                pricePiasters: z.number().int().nullable(),
                startingPricePiasters: z.number().int().nullable(),
              })
              .strict(),
          ),
        })
        .strict(),
    },
  ],
  "GET /api/v1/customer/products/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          product: customerProductDetailSchema,
          store: z
            .object({
              id: z.number().int(),
              name: z.string(),
              isOpen: z.boolean(),
              estimatedDeliveryMinutes: z.number().int(),
            })
            .strict(),
        })
        .strict(),
    },
  ],
  "GET /api/v1/customer/stores/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          store: z
            .object({
              id: z.number().int(),
              name: z.string(),
              logoUrl: z.string().nullable(),
              coverUrl: z.string().nullable(),
              categoryId: z.number().int(),
              categoryName: z.string(),
              phone: z.string(),
              addressText: z.string().nullable(),
              isOpen: z.boolean(),
              closesAt: z.string().nullable(),
              opensAt: z.string().nullable(),
              opensInDays: z.number().int().nullable(),
              hasOffers: z.boolean(),
              maxDiscountPercent: z.number().nullable(),
              isNew: z.boolean(),
              distanceMeters: z.number().nullable(),
              estimatedDeliveryMinutes: z.number().int(),
              ratingAvg: z.number(),
              ratingCount: z.number().int(),
              workingHours: z.array(
                z
                  .object({
                    dayOfWeek: z.number().int(),
                    openTime: z.string(),
                    closeTime: z.string(),
                    isClosedDay: z.boolean(),
                  })
                  .strict(),
              ),
            })
            .strict(),
        })
        .strict(),
    },
  ],
  "GET /api/v1/customer/issues": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ issues: z.array(customerIssueSchema) }).strict(),
    },
  ],
  "GET /api/v1/customer/me": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ customer: customerProfileSchema }).strict(),
    },
  ],
  "PATCH /api/v1/customer/me": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ customer: customerProfileSchema }).strict(),
    },
  ],
  "POST /api/v1/customer/me/email/request": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          message: z.string(),
          expiresInSeconds: z.number().int(),
        })
        .strict(),
    },
  ],
  "POST /api/v1/customer/me/email/verify": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ customer: customerProfileSchema }).strict(),
    },
  ],
  "PATCH /api/v1/customer/me/password": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          message: z.string(),
          requiresRelogin: z.literal(false),
          hasPassword: z.literal(true),
        })
        .strict(),
    },
  ],
  "DELETE /api/v1/customer/me": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: messageResponseSchema,
    },
  ],
};
