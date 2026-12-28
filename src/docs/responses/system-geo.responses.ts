import { z } from "zod";
import { geoDeliveryAreaPreviewSchema, geoRegionSchema } from "./shared.responses.ts";
import type { EndpointResponsesMap } from "./types.ts";

const healthSchema = z
  .object({
    status: z.literal("ok"),
    brand: z.literal("Otlob In"),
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
      body: {
        status: "ok",
        brand: "Otlob In",
      },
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
        message: "المنطقة الحالية غير مدعومة حالياً في خدمة التوصيل",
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
      body: {
        lat: 31.095,
        lng: 31.3035,
        resolved: true,
        city: "نبروه",
        addressText: "شارع الجمهورية، نبروه، الدقهلية",
        supported: true,
        region: { code: "nabroh", name: "مركز نبروه" },
        coverageMessage: null,
        deliveryArea: {
          id: 1,
          name: "مدينة نبروه",
          displayName: "مدينة نبروه",
          zoneId: 1,
          zoneName: "مدينة نبروه",
          matchType: "direct",
          distanceMeters: 3,
          baseDeliveryFeePiasters: 1500,
          extraStoreFeePiasters: 1000,
        },
      },
    },
  ],
};
