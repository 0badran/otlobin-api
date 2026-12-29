import { z } from "zod";
import { unitTypeSchema } from "./shared.responses.ts";
import type { EndpointResponsesMap } from "./types.ts";

const itemUnavailabilityReasonSchema = z.enum([
  "PRODUCT_ARCHIVED",
  "PRODUCT_PAUSED",
  "VARIANT_ARCHIVED",
  "VARIANT_PAUSED",
]);

export const customerCartResponseSchema = z
  .object({
    cart: z
      .object({
        cartId: z.number().int(),
        stores: z.array(
          z
            .object({
              storeId: z.number().int(),
              storeName: z.string(),
              categoryId: z.number().int(),
              isCurrentlyOpen: z.boolean(),
              hasUnavailableItems: z.boolean(),
              subtotalPiasters: z.number().int(),
              items: z.array(
                z
                  .object({
                    cartItemId: z.number().int(),
                    productId: z.number().int(),
                    variantId: z.number().int(),
                    masterProductId: z.number().int().nullable(),
                    barcode: z.string().nullable(),
                    productName: z.string(),
                    variantLabel: z.string(),
                    variantCount: z.number().int(),
                    unitType: unitTypeSchema,
                    quantity: z.number().int(),
                    notes: z.string().nullable(),
                    unitPricePiasters: z.number().int().nullable(),
                    finalUnitPricePiasters: z.number().int().nullable(),
                    totalPricePiasters: z.number().int().nullable(),
                    isAvailable: z.boolean(),
                    unavailableReason: itemUnavailabilityReasonSchema.nullable(),
                    unavailableMessage: z.string().nullable(),
                    imageUrl: z.string().nullable(),
                  })
                  .strict(),
              ),
            })
            .strict(),
        ),
        hasUnavailableItems: z.boolean(),
        stopsCount: z.number().int(),
        subtotalPiasters: z.number().int(),
        deliveryFeeBreakdown: z
          .object({
            areaId: z.number().int().nullable(),
            areaName: z.string().nullable(),
            zoneId: z.number().int().nullable(),
            zoneName: z.string().nullable(),
            areaMatchType: z.enum(["direct", "nearest"]),
            areaDistanceMeters: z.number(),
            baseDeliveryFeePiasters: z.number().int(),
            extraStopsFeePiasters: z.number().int(),
            totalDeliveryFeePiasters: z.number().int(),
          })
          .strict()
          .nullable(),
        deliveryCoverageError: z.string().nullable(),
        appliedDebtPiasters: z.number().int(),
        totalCustomerDuePiasters: z.number().int(),
        estimatedMinutes: z.number().int(),
        minOrderCheck: z
          .object({
            enabled: z.boolean(),
            minAmountPiasters: z.number().int().nullable(),
            satisfied: z.boolean(),
          })
          .strict(),
        maxOrderCheck: z
          .object({
            enabled: z.boolean(),
            maxAmountPiasters: z.number().int().nullable(),
            satisfied: z.boolean(),
          })
          .strict(),
      })
      .strict(),
  })
  .strict();

export const SAMPLE_CART_BODY = {
  cart: {
    cartId: 7,
    stores: [
      {
        storeId: 1,
        storeName: "سوبر ماركت البركة",
        categoryId: 1,
        isCurrentlyOpen: true,
        hasUnavailableItems: false,
        subtotalPiasters: 9000,
        items: [
          {
            cartItemId: 15,
            productId: 10,
            variantId: 20,
            masterProductId: 5,
            barcode: "6221000000001",
            productName: "لبن جهينة كامل الدسم 1 لتر",
            variantLabel: "عبوة 1 لتر",
            variantCount: 2,
            unitType: "pack",
            quantity: 2,
            notes: null,
            unitPricePiasters: 5000,
            finalUnitPricePiasters: 4500,
            totalPricePiasters: 9000,
            isAvailable: true,
            unavailableReason: null,
            unavailableMessage: null,
            imageUrl: "/uploads/products/milk-1l.webp",
          },
        ],
      },
    ],
    hasUnavailableItems: false,
    stopsCount: 1,
    subtotalPiasters: 9000,
    deliveryFeeBreakdown: {
      areaId: 1,
      areaName: "مدينة نبروه",
      zoneId: 1,
      zoneName: "مدينة نبروه",
      areaMatchType: "direct",
      areaDistanceMeters: 12,
      baseDeliveryFeePiasters: 1500,
      extraStopsFeePiasters: 0,
      totalDeliveryFeePiasters: 1500,
    },
    deliveryCoverageError: null,
    appliedDebtPiasters: 0,
    totalCustomerDuePiasters: 10500,
    estimatedMinutes: 25,
    minOrderCheck: { enabled: true, minAmountPiasters: 5000, satisfied: true },
    maxOrderCheck: { enabled: false, maxAmountPiasters: null, satisfied: true },
  },
};

const EMPTY_CART_BODY = {
  cart: {
    cartId: 7,
    stores: [],
    hasUnavailableItems: false,
    stopsCount: 0,
    subtotalPiasters: 0,
    deliveryFeeBreakdown: null,
    deliveryCoverageError: null,
    appliedDebtPiasters: 0,
    totalCustomerDuePiasters: 0,
    estimatedMinutes: 25,
    minOrderCheck: { enabled: true, minAmountPiasters: 5000, satisfied: false },
    maxOrderCheck: { enabled: false, maxAmountPiasters: null, satisfied: true },
  },
};

export const cartResponses: EndpointResponsesMap = {
  "GET /api/v1/cart": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: customerCartResponseSchema,
      body: SAMPLE_CART_BODY,
    },
  ],
  "POST /api/v1/cart/items": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: customerCartResponseSchema,
      body: SAMPLE_CART_BODY,
    },
  ],
  "PATCH /api/v1/cart/items/{itemId}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: customerCartResponseSchema,
      body: SAMPLE_CART_BODY,
    },
  ],
  "DELETE /api/v1/cart/items/{itemId}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: customerCartResponseSchema,
      body: EMPTY_CART_BODY,
    },
  ],
  "DELETE /api/v1/cart": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: customerCartResponseSchema,
      body: EMPTY_CART_BODY,
    },
  ],
};
