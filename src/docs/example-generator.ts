import { z } from "zod";
import { BRAND_NAME, BRAND_NAME_AR, ORDER_NUMBER_PREFIX } from "../config/constants.ts";
import type { ResponseVariantSpec } from "./responses/types.ts";

export type JsonSchema = {
  type?: string | string[];
  const?: unknown;
  enum?: unknown[];
  default?: unknown;
  example?: unknown;
  nullable?: boolean;
  format?: string;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  exclusiveMaximum?: number;
  minLength?: number;
  maxLength?: number;
  minItems?: number;
  properties?: Record<string, JsonSchema>;
  additionalProperties?: boolean | JsonSchema;
  items?: JsonSchema;
  required?: string[];
  anyOf?: JsonSchema[];
  oneOf?: JsonSchema[];
  allOf?: JsonSchema[];
  $ref?: string;
  $defs?: Record<string, JsonSchema>;
  definitions?: Record<string, JsonSchema>;
};

export const FIELD_EXAMPLES: Record<string, unknown> = {
  brand: BRAND_NAME,
  brandName: BRAND_NAME,
  brandNameAr: BRAND_NAME_AR,
  orderNumber: `${ORDER_NUMBER_PREFIX}-482910`,
  stopCode: `${ORDER_NUMBER_PREFIX}-482910-1`,
  email: "user@example.com",
  supportEmail: "info@engzz.site",
  supportPhone: "01000000000",
  supportWhatsapp: "201000000000",
  termsUrl: "https://engzz.site/terms",
  phone: "01012345678",
  secondaryPhone: "01112345678",
  ownerPhone: "01012345678",
  password: "{{password}}",
  currentPassword: "{{storePassword}}",
  newPassword: "NewPassword@123",
  ownerPassword: "Store@123456",
  code: "123456",
  otp: "123456",
  accessToken: "<jwt-access-token>",
  refreshToken: "<jwt-refresh-token>",
  registrationToken: "<registration-token>",
  idToken: "google-or-apple-id-token",
  identityToken: "apple-identity-token",
  token: "fcm-device-token",
  platform: "android",
  name: "منتج تجريبي",
  title: `${BRAND_NAME_AR} - تحديث الطلب`,
  body: `تم تحديث حالة الطلب ${ORDER_NUMBER_PREFIX}-482910`,
  message: "تمت العملية بنجاح",
  ownerName: "أحمد محمد",
  storeName: "ماركت النور",
  driverName: "محمود السيد",
  companyName: "شركة نبروه للشحن",
  zoneName: "مدينة نبروه",
  areaName: "مدينة نبروه",
  displayName: "مدينة نبروه",
  categoryName: "بقالة",
  subCategoryName: "ألبان ومنتجاتها",
  label: "المنزل",
  variantLabel: "عبوة 1 كجم",
  featuredLabel: "الأكثر طلباً",
  street: "شارع الجمهورية",
  building: "12",
  floor: "3",
  apartment: "5",
  landmark: "بجوار المسجد",
  addressText: "نبروه - شارع البحر",
  city: "نبروه",
  description: "وصف مختصر",
  notes: "ملاحظة اختيارية",
  referenceNote: "تحويل فودافون كاش رقم 123456",
  vehicleType: "motorcycle",
  driverId: 1,
  reason: "نفاد الكمية",
  rejectionReason: "البيانات غير مكتملة",
  barcode: "6221000000001",
  existingImageUrl: "/uploads/products/example.webp",
  imageUrl: "/uploads/products/example.webp",
  photoUrl: "/uploads/avatars/example.webp",
  avatarUrl: "/uploads/avatars/example.webp",
  coverUrl: "/uploads/stores/cover.webp",
  bannerUrl: "/uploads/banners/banner.webp",
  url: "/uploads/products/example.webp",
  openTime: "09:00",
  closeTime: "23:00",
  lat: 31.119,
  lng: 31.298,
  distanceKm: 1.4,
  distanceMeters: 1400,
  nearestCompanyDistanceMeters: 1200,
  pricePiasters: 5000,
  amountPiasters: 5000,
  finalPricePiasters: 4500,
  startingPricePiasters: 4500,
  subtotalPiasters: 5000,
  deliveryFeePiasters: 1500,
  baseDeliveryFeePiasters: 1500,
  extraStoreFeePiasters: 1000,
  extraStopsFeePiasters: 1000,
  minOrderAmountPiasters: 5000,
  totalPiasters: 6500,
  totalCustomerDuePiasters: 6500,
  commissionPiasters: 500,
  discountValue: 10,
  baseDeliveryMinutes: 25,
  extraStopDeliveryMinutes: 10,
  deliveryTimeBufferMinutes: 10,
  bufferMinutes: 10,
  minMinutes: 25,
  maxMinutes: 35,
  quantity: 1,
  categoryId: 1,
  subCategoryId: 1,
  addressId: 1,
  variantId: 1,
  orderStopId: 1,
  dayOfWeek: 0,
  sortOrder: 0,
  rating: 5,
  driverRating: 5,
  idempotencyKey: "checkout-retry-key-12345",
  deviceName: "Samsung A55",
  deviceLabel: "Samsung A55",
  q: "حليب",
  search: "ماركت",
  from: "2026-12-01",
  to: "2026-12-31",
};

function resolveRef(
  ref: string,
  defs: Record<string, JsonSchema> | undefined,
): JsonSchema | undefined {
  if (!defs) return undefined;
  const parts = ref.split("/");
  const name = parts[parts.length - 1];
  return name ? defs[name] : undefined;
}

function normalizeSchemaType(schema: JsonSchema): string | undefined {
  if (Array.isArray(schema.type)) {
    return schema.type.find((t) => t !== "null") ?? schema.type[0];
  }
  return schema.type;
}

function clampStringLength(value: string, schema: JsonSchema): string {
  let out = value;
  if (typeof schema.minLength === "number" && out.length < schema.minLength) {
    out = out.padEnd(schema.minLength, "a");
  }
  if (typeof schema.maxLength === "number" && out.length > schema.maxLength) {
    out = out.slice(0, schema.maxLength);
  }
  return out;
}

function resolveNumber(schema: JsonSchema, isInteger: boolean): number {
  const min =
    typeof schema.minimum === "number"
      ? schema.minimum
      : typeof schema.exclusiveMinimum === "number"
        ? isInteger
          ? Math.floor(schema.exclusiveMinimum) + 1
          : schema.exclusiveMinimum + 0.01
        : undefined;
  const max =
    typeof schema.maximum === "number"
      ? schema.maximum
      : typeof schema.exclusiveMaximum === "number"
        ? isInteger
          ? Math.ceil(schema.exclusiveMaximum) - 1
          : schema.exclusiveMaximum - 0.01
        : undefined;

  if (min !== undefined && max !== undefined) {
    const mid = (min + max) / 2;
    return isInteger ? Math.round(mid) : Number(mid.toFixed(4));
  }
  if (min !== undefined) {
    return isInteger ? Math.max(1, Math.ceil(min)) : Math.max(1, min);
  }
  if (max !== undefined) {
    return isInteger ? Math.min(1, Math.floor(max)) : Math.min(1, max);
  }
  return 1;
}

function isNumberWithinBounds(value: number, schema: JsonSchema, isInteger: boolean): boolean {
  if (isInteger && !Number.isInteger(value)) return false;
  if (typeof schema.minimum === "number" && value < schema.minimum) return false;
  if (typeof schema.exclusiveMinimum === "number" && value <= schema.exclusiveMinimum) return false;
  if (typeof schema.maximum === "number" && value > schema.maximum) return false;
  if (typeof schema.exclusiveMaximum === "number" && value >= schema.exclusiveMaximum) return false;
  return true;
}

export function generateSampleValue(
  schema: JsonSchema | undefined,
  key?: string,
  depth = 0,
  rootDefs?: Record<string, JsonSchema>,
): unknown {
  if (!schema || depth > 8) return null;

  const defs = schema.$defs ?? schema.definitions ?? rootDefs;
  if (schema.$ref) {
    const resolved = resolveRef(schema.$ref, defs);
    return resolved ? generateSampleValue(resolved, key, depth + 1, defs) : null;
  }

  if (schema.const !== undefined) return schema.const;
  if (schema.example !== undefined) return schema.example;
  if (schema.default !== undefined) return schema.default;

  if (schema.anyOf?.length) {
    const nonNull = schema.anyOf.find((s) => normalizeSchemaType(s) !== "null") ?? schema.anyOf[0];
    return generateSampleValue(nonNull, key, depth + 1, defs);
  }
  if (schema.oneOf?.length) {
    const nonNull = schema.oneOf.find((s) => normalizeSchemaType(s) !== "null") ?? schema.oneOf[0];
    return generateSampleValue(nonNull, key, depth + 1, defs);
  }
  if (schema.allOf?.length) {
    const merged: Record<string, unknown> = {};
    for (const part of schema.allOf) {
      const value = generateSampleValue(part, key, depth + 1, defs);
      if (value && typeof value === "object" && !Array.isArray(value)) {
        Object.assign(merged, value);
      }
    }
    return merged;
  }

  if (schema.enum?.length) return schema.enum[0];

  const schemaType = normalizeSchemaType(schema);

  if (key && key in FIELD_EXAMPLES) {
    const example = FIELD_EXAMPLES[key];
    if (schemaType === "string" && typeof example === "string") {
      if (!schema.format) {
        return clampStringLength(example, schema);
      }
      if (schema.format === "email" && example.includes("@")) return example;
      if (schema.format === "uri" && example.startsWith("http")) return example;
    } else if (
      (schemaType === "integer" || schemaType === "number") &&
      typeof example === "number" &&
      isNumberWithinBounds(example, schema, schemaType === "integer")
    ) {
      return example;
    } else if (schemaType === "boolean" && typeof example === "boolean") {
      return example;
    }
  }

  switch (schemaType) {
    case "string":
      if (schema.format === "email") return "user@example.com";
      if (schema.format === "date-time") return "2026-12-31T23:59:59.000Z";
      if (schema.format === "date") return "2026-12-31";
      if (schema.format === "uri" || schema.format === "url") return "https://example.com";
      if (schema.format === "uuid") return "00000000-0000-4000-8000-000000000001";
      return clampStringLength(key ? `${key}_example` : "string", schema);
    case "integer":
      return resolveNumber(schema, true);
    case "number":
      return resolveNumber(schema, false);
    case "boolean":
      return true;
    case "null":
      return null;
    case "array": {
      if (!schema.items) return [];
      const count = Math.max(1, schema.minItems ?? 1);
      const itemKey = key === "variants" ? "__variant" : undefined;
      return Array.from({ length: count }, () =>
        generateSampleValue(schema.items, itemKey, depth + 1, defs),
      );
    }
    case "object": {
      const out: Record<string, unknown> = {};
      const props = schema.properties ?? {};
      for (const [propKey, propSchema] of Object.entries(props)) {
        if (key === "__variant" && propKey === "label") {
          out[propKey] = "عبوة 1 كجم";
          continue;
        }
        out[propKey] = generateSampleValue(propSchema, propKey, depth + 1, defs);
      }
      if (
        Object.keys(props).length === 0 &&
        schema.additionalProperties &&
        typeof schema.additionalProperties === "object"
      ) {
        out.exampleKey = generateSampleValue(
          schema.additionalProperties,
          "exampleKey",
          depth + 1,
          defs,
        );
      }
      return out;
    }
    default:
      return null;
  }
}

const ZOD_EXAMPLE_CACHE = new WeakMap<z.ZodType, Record<string, unknown>>();

export function generateExampleFromZod(schema: z.ZodType): Record<string, unknown> {
  const cached = ZOD_EXAMPLE_CACHE.get(schema);
  if (cached) return cached;

  const jsonSchema = z.toJSONSchema(schema, {
    unrepresentable: "any",
    io: "output",
  }) as JsonSchema;
  const generated = generateSampleValue(jsonSchema, undefined, 0, jsonSchema.$defs);
  const result = (
    generated && typeof generated === "object" && !Array.isArray(generated)
      ? generated
      : {}
  ) as Record<string, unknown>;

  ZOD_EXAMPLE_CACHE.set(schema, result);
  return result;
}

export function resolveResponseExample(variant: ResponseVariantSpec): Record<string, unknown> {
  return variant.body ?? generateExampleFromZod(variant.schema);
}
