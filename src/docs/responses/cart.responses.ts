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

export const cartResponses: EndpointResponsesMap = {
  "GET /api/v1/cart": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: customerCartResponseSchema,
    },
  ],
  "POST /api/v1/cart/items": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: customerCartResponseSchema,
    },
  ],
  "PATCH /api/v1/cart/items/{itemId}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: customerCartResponseSchema,
    },
  ],
  "DELETE /api/v1/cart/items/{itemId}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: customerCartResponseSchema,
    },
  ],
  "DELETE /api/v1/cart": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: customerCartResponseSchema,
    },
  ],
};
