import { z } from "zod";
import { BRAND_NAME, BRAND_NAME_AR } from "../../config/constants.ts";
import { MESSAGES } from "../../locales/ar.ts";
import {
  geoDeliveryAreaPreviewSchema,
  geoRegionSchema,
  headerDeliveryTimeSchema,
} from "./shared.responses.ts";
import type { EndpointResponsesMap } from "./types.ts";

const healthSchema = z
  .object({
    status: z.literal("ok"),
    brand: z.literal(BRAND_NAME),
  })
  .strict();

export const appSettingsSchema = z
  .object({
    brandName: z.literal(BRAND_NAME),
    brandNameAr: z.literal(BRAND_NAME_AR),
    supportPhone: z.string().nullable(),
    supportWhatsapp: z.string().nullable(),
    supportEmail: z.string().nullable(),
    termsUrl: z.string().nullable(),
    minOrderEnabled: z.boolean(),
    minOrderAmountPiasters: z.number().int().nullable(),
    baseDeliveryMinutes: z.number().int(),
    extraStopDeliveryMinutes: z.number().int(),
    deliveryTimeBufferMinutes: z.number().int(),
    deliveryTime: headerDeliveryTimeSchema,
  })
  .strict();

const geoCheckSchema = z
  .object({
    lat: z.number(),
    lng: z.number(),
    supported: z.boolean(),
    region: geoRegionSchema.nullable(),
    message: z.string().nullable(),
    deliveryArea: geoDeliveryAreaPreviewSchema.nullable(),
  })
  .strict();

const geoReverseSchema = z
  .object({
    lat: z.number(),
    lng: z.number(),
    resolved: z.boolean(),
    city: z.string().nullable(),
    addressText: z.string().nullable(),
    supported: z.boolean(),
    region: geoRegionSchema.nullable(),
    coverageMessage: z.string().nullable(),
    deliveryArea: geoDeliveryAreaPreviewSchema.nullable(),
  })
  .strict();

export const systemGeoResponses: EndpointResponsesMap = {
  "GET /health": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: healthSchema,
    },
  ],
  "GET /api/v1/app-settings": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: appSettingsSchema,
    },
  ],
  "GET /api/v1/geo/check": [
    {
      name: "200 OK (Supported)",
      status: 200,
      statusText: "OK",
      schema: geoCheckSchema,
      description: "Coordinates fall inside a supported delivery region.",
      body: {
        lat: 31.119,
        lng: 31.298,
        supported: true,
        region: { code: "nabroh", name: "مركز نبروه" },
        message: null,
        deliveryArea: {
          id: 7,
          name: "نشا",
          displayName: "بالقرب من نشا",
          zoneId: 3,
          zoneName: "قرى مركز نبروه — النطاق الثاني",
          matchType: "nearest",
          distanceMeters: 1650,
          baseDeliveryFeePiasters: 5000,
          extraStoreFeePiasters: 1000,
        },
      },
    },
    {
      name: "200 OK (Unsupported)",
      status: 200,
      statusText: "OK",
      schema: geoCheckSchema,
      description: "Coordinates fall outside supported delivery regions.",
      body: {
        lat: 30.0444,
        lng: 31.2357,
        supported: false,
        region: null,
        message: MESSAGES.geo.outOfCoverage,
        deliveryArea: null,
      },
    },
  ],
  "GET /api/v1/geo/reverse": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: geoReverseSchema,
    },
  ],
};
