import { BRAND_NAME } from "../config/constants.ts";
import { buildOpenApiSpec } from "./openapi.ts";
import { ENDPOINT_RESPONSES } from "./responses/index.ts";

export type PostmanAudience = "customer" | "store" | "shipping-company" | "driver" | "admin";

type OpenApiSpec = ReturnType<typeof buildOpenApiSpec>;
type JsonSchema = {
  type?: string;
  enum?: unknown[];
  default?: unknown;
  example?: unknown;
  nullable?: boolean;
  format?: string;
  minimum?: number;
  maximum?: number;
  properties?: Record<string, JsonSchema>;
  items?: JsonSchema;
  required?: string[];
  anyOf?: JsonSchema[];
  oneOf?: JsonSchema[];
  allOf?: JsonSchema[];
};

type OpenApiParameter = {
  name: string;
  in: string;
  required?: boolean;
  description?: string;
  schema?: JsonSchema;
};

type OpenApiOperation = {
  tags?: string[];
  summary?: string;
  description?: string;
  security?: Array<Record<string, unknown>>;
  parameters?: OpenApiParameter[];
  requestBody?: {
    content?: Record<string, { schema?: JsonSchema }>;
  };
};

interface PostmanVariable {
  key: string;
  value: string;
  type?: "string";
}

interface PostmanHeader {
  key: string;
  value: string;
  type: "text";
}

interface PostmanQueryParam {
  key: string;
  value: string;
  disabled?: boolean;
  description?: string;
}

interface PostmanFormDataParam {
  key: string;
  type: "text" | "file";
  value?: string;
  src?: string[];
  description?: string;
}

interface PostmanResponseExample {
  name: string;
  originalRequest: PostmanRequestItem["request"];
  status: string;
  code: number;
  _postman_previewlanguage: "json";
  header: PostmanHeader[];
  body: string;
}

interface PostmanRequestItem {
  name: string;
  event?: Array<{
    listen: "test";
    script: {
      type: "text/javascript";
      exec: string[];
    };
  }>;
  request: {
    auth?: { type: "noauth" };
    method: string;
    header: PostmanHeader[];
    url: {
      raw: string;
      host: string[];
      path: string[];
      query?: PostmanQueryParam[];
    };
    body?:
      | {
          mode: "raw";
          raw: string;
          options: { raw: { language: "json" } };
        }
      | {
          mode: "formdata";
          formdata: PostmanFormDataParam[];
        };
    description?: string;
  };
  response: PostmanResponseExample[];
}

interface PostmanFolder {
  name: string;
  item: PostmanRequestItem[];
}

export interface PostmanCollection {
  info: {
    _postman_id: string;
    name: string;
    description: string;
    schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json";
  };
  auth: {
    type: "bearer";
    bearer: Array<{ key: "token"; value: "{{accessToken}}"; type: "string" }>;
  };
  variable: PostmanVariable[];
  item: PostmanFolder[];
}

const HTTP_METHODS = ["get", "post", "put", "patch", "delete"] as const;

const SHARED_AUTH_PATHS = new Set([
  "/api/v1/auth/refresh",
  "/api/v1/auth/logout",
  "/api/v1/auth/device-tokens",
]);

const CUSTOMER_FOLDER_ORDER = [
  "00 - System & Geo",
  "01 - Auth (Customer)",
  "02 - Home & Catalog",
  "03 - Profile & Addresses",
  "04 - Cart",
  "05 - Orders, Tracking & Feedback",
  "06 - Notifications",
] as const;

const STORE_FOLDER_ORDER = [
  "00 - System",
  "01 - Auth (Store)",
  "02 - Store Profile & Settings",
  "03 - Catalog & Products",
  "04 - Order Stops & Fulfillment",
  "05 - Returns, Stats & Notifications",
] as const;

const SHIPPING_COMPANY_FOLDER_ORDER = [
  "00 - System & Geo",
  "01 - Auth (Shipping Company)",
  "02 - Company Profile",
  "03 - Drivers Management",
  "04 - Orders & Dispatch",
  "05 - Commission & Stats",
  "06 - Notifications",
] as const;

const DRIVER_FOLDER_ORDER = [
  "00 - System",
  "01 - Auth (Driver)",
  "02 - Driver Profile",
  "03 - Active Orders & Delivery",
  "04 - Notifications",
] as const;

const ADMIN_FOLDER_ORDER = [
  "00 - System & Geo",
  "01 - Auth (Admin)",
  "02 - Platform Config & Banners",
  "03 - Master Catalog & Featured",
  "04 - Stores, Join Requests & Accounts",
  "05 - Orders, Dispatch, Issues & Returns",
  "06 - Shipping Companies & Commission",
  "07 - Notifications",
] as const;

const FIELD_EXAMPLES: Record<string, unknown> = {
  email: "user@example.com",
  phone: "01012345678",
  secondaryPhone: "01112345678",
  ownerPhone: "01012345678",
  password: "{{password}}",
  currentPassword: "{{storePassword}}",
  newPassword: "NewPassword@123",
  ownerPassword: "Store@123456",
  code: "123456",
  otp: "123456",
  registrationToken: "{{registrationToken}}",
  refreshToken: "{{refreshToken}}",
  idToken: "google-or-apple-id-token",
  identityToken: "apple-identity-token",
  token: "fcm-device-token",
  platform: "android",
  name: "منتج تجريبي",
  ownerName: "أحمد محمد",
  label: "المنزل",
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
  barcode: "6221000000001",
  existingImageUrl: "/uploads/products/example.webp",
  openTime: "09:00",
  closeTime: "23:00",
  lat: 31.119,
  lng: 31.298,
  pricePiasters: 5000,
  discountValue: 10,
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
  q: "حليب",
  search: "ماركت",
  from: "2026-12-01",
  to: "2026-12-31",
};

const REQUIRED_QUERY_OVERRIDES: Record<string, string[]> = {
  "/api/v1/geo/check": ["lat", "lng"],
  "/api/v1/geo/reverse": ["lat", "lng"],
  "/api/v1/customer/products/search": ["q"],
};
const AUTO_SAVE_TOKENS_SCRIPT = [
  "if (pm.response.code >= 200 && pm.response.code < 300) {",
  "  const data = pm.response.json();",
  "  if (data.accessToken) pm.collectionVariables.set('accessToken', data.accessToken);",
  "  if (data.refreshToken) pm.collectionVariables.set('refreshToken', data.refreshToken);",
  "  if (data.registrationToken) pm.collectionVariables.set('registrationToken', data.registrationToken);",
  "}",
];

function resolveCustomerFolder(path: string, tag: string): string | null {
  if (path === "/health" || tag === "Geo") return "00 - System & Geo";
  if (
    path.startsWith("/api/v1/auth/customer/") ||
    SHARED_AUTH_PATHS.has(path)
  ) {
    return "01 - Auth (Customer)";
  }
  if (tag === "Notifications") return "06 - Notifications";
  if (tag === "Cart") return "04 - Cart";
  if (tag === "Orders" || path === "/api/v1/customer/issues") {
    return "05 - Orders, Tracking & Feedback";
  }
  if (tag === "Customer") {
    if (
      path.startsWith("/api/v1/customer/delivery-areas") ||
      path.startsWith("/api/v1/customer/addresses") ||
      path.startsWith("/api/v1/customer/me")
    ) {
      return "03 - Profile & Addresses";
    }
    return "02 - Home & Catalog";
  }
  return null;
}

function resolveStoreFolder(path: string, tag: string): string | null {
  if (path === "/health") return "00 - System";
  if (
    path === "/api/v1/auth/staff/login" ||
    path === "/api/v1/auth/logout-all" ||
    SHARED_AUTH_PATHS.has(path) ||
    path === "/api/v1/store/join-requests" ||
    path === "/api/v1/store/me/password"
  ) {
    return "01 - Auth (Store)";
  }
  if (tag === "Notifications") return "05 - Returns, Stats & Notifications";
  if (tag === "Store") {
    if (path === "/api/v1/store/returns" || path === "/api/v1/store/stats") {
      return "05 - Returns, Stats & Notifications";
    }
    if (path.startsWith("/api/v1/store/stops")) {
      return "04 - Order Stops & Fulfillment";
    }
    if (
      path.startsWith("/api/v1/store/catalog") ||
      path.startsWith("/api/v1/store/products") ||
      path.startsWith("/api/v1/store/variants")
    ) {
      return "03 - Catalog & Products";
    }
    return "02 - Store Profile & Settings";
  }
  return null;
}

function resolveShippingCompanyFolder(path: string, tag: string): string | null {
  if (path === "/health" || tag === "Geo") return "00 - System & Geo";
  if (
    path === "/api/v1/auth/staff/login" ||
    path === "/api/v1/auth/logout-all" ||
    SHARED_AUTH_PATHS.has(path) ||
    path === "/api/v1/shipping-company/me/password"
  ) {
    return "01 - Auth (Shipping Company)";
  }
  if (tag === "Notifications") return "06 - Notifications";
  if (tag === "Shipping company") {
    if (path.startsWith("/api/v1/shipping-company/me")) {
      return "02 - Company Profile";
    }
    if (path.startsWith("/api/v1/shipping-company/drivers")) {
      return "03 - Drivers Management";
    }
    if (path.startsWith("/api/v1/shipping-company/orders")) {
      return "04 - Orders & Dispatch";
    }
    if (
      path.startsWith("/api/v1/shipping-company/commission") ||
      path === "/api/v1/shipping-company/stats"
    ) {
      return "05 - Commission & Stats";
    }
  }
  return null;
}

function resolveDriverFolder(path: string, tag: string): string | null {
  if (path === "/health") return "00 - System";
  if (path === "/api/v1/auth/staff/login" || SHARED_AUTH_PATHS.has(path)) {
    return "01 - Auth (Driver)";
  }
  if (tag === "Notifications") return "04 - Notifications";
  if (tag === "Driver") {
    if (path.startsWith("/api/v1/driver/profile") || path === "/api/v1/driver/password") {
      return "02 - Driver Profile";
    }
    return "03 - Active Orders & Delivery";
  }
  return null;
}

function resolveAdminFolder(path: string, tag: string): string | null {
  if (path === "/health" || tag === "Geo") return "00 - System & Geo";
  if (path === "/api/v1/auth/staff/login" || SHARED_AUTH_PATHS.has(path)) {
    return "01 - Auth (Admin)";
  }
  if (tag === "Notifications") return "07 - Notifications";
  if (tag === "Admin") {
    if (
      path.startsWith("/api/v1/admin/settings") ||
      path.startsWith("/api/v1/admin/categories") ||
      path.startsWith("/api/v1/admin/banners") ||
      path.startsWith("/api/v1/admin/delivery-zones") ||
      path.startsWith("/api/v1/admin/delivery-areas")
    ) {
      return "02 - Platform Config & Banners";
    }
    if (
      path.startsWith("/api/v1/admin/master-products") ||
      path.startsWith("/api/v1/admin/products/featured") ||
      path.endsWith("/promote-to-master") ||
      path.endsWith("/featured")
    ) {
      return "03 - Master Catalog & Featured";
    }
    if (
      path === "/api/v1/admin/shipping-companies" ||
      path.startsWith("/api/v1/admin/commission/")
    ) {
      return "06 - Shipping Companies & Commission";
    }
    if (
      path === "/api/v1/admin/orders" ||
      path.startsWith("/api/v1/admin/orders/") ||
      path.startsWith("/api/v1/admin/stops/") ||
      path === "/api/v1/admin/stores/reliability" ||
      path.startsWith("/api/v1/admin/issues") ||
      path === "/api/v1/admin/returns"
    ) {
      return "05 - Orders, Dispatch, Issues & Returns";
    }
    return "04 - Stores, Join Requests & Accounts";
  }
  return null;
}

function generateSampleValue(schema: JsonSchema | undefined, key?: string, depth = 0): unknown {
  if (!schema || depth > 5) return null;

  if (schema.example !== undefined) return schema.example;
  if (schema.default !== undefined) return schema.default;

  if (schema.anyOf?.length) {
    const nonNull = schema.anyOf.find((s) => s.type !== "null") ?? schema.anyOf[0];
    return generateSampleValue(nonNull, key, depth + 1);
  }
  if (schema.oneOf?.length) {
    const nonNull = schema.oneOf.find((s) => s.type !== "null") ?? schema.oneOf[0];
    return generateSampleValue(nonNull, key, depth + 1);
  }
  if (schema.allOf?.length) {
    const merged: Record<string, unknown> = {};
    for (const part of schema.allOf) {
      const value = generateSampleValue(part, key, depth + 1);
      if (value && typeof value === "object" && !Array.isArray(value)) {
        Object.assign(merged, value);
      }
    }
    return merged;
  }

  if (schema.enum?.length) return schema.enum[0];

  if (key && key in FIELD_EXAMPLES) {
    const example = FIELD_EXAMPLES[key];
    if (
      (schema.type === "string" && typeof example === "string") ||
      ((schema.type === "integer" || schema.type === "number") && typeof example === "number") ||
      (schema.type === "boolean" && typeof example === "boolean")
    ) {
      return example;
    }
  }

  switch (schema.type) {
    case "string":
      if (schema.format === "email") return "user@example.com";
      if (schema.format === "date-time") return "2026-12-31T23:59:59.000Z";
      if (schema.format === "date") return "2026-12-31";
      if (schema.format === "uri") return "https://example.com";
      return key ? `${key}_example` : "string";
    case "integer":
      if (typeof schema.minimum === "number") {
        return Math.max(1, Math.ceil(schema.minimum));
      }
      return 1;
    case "number":
      if (typeof schema.minimum === "number" && typeof schema.maximum === "number") {
        return Number(((schema.minimum + schema.maximum) / 2).toFixed(4));
      }
      return 1;
    case "boolean":
      return true;
    case "array":
      return schema.items ? [generateSampleValue(schema.items, key === "variants" ? "__variant" : undefined, depth + 1)] : [];
    case "object": {
      const out: Record<string, unknown> = {};
      const props = schema.properties ?? {};
      for (const [propKey, propSchema] of Object.entries(props)) {
        if (key === "__variant" && propKey === "label") {
          out[propKey] = "عبوة 1 كجم";
          continue;
        }
        out[propKey] = generateSampleValue(propSchema, propKey, depth + 1);
      }
      return out;
    }
    default:
      return null;
  }
}

function pathParamToVariable(path: string, paramName: string): string {
  if (paramName !== "id") return `{{${paramName}}}`;
  if (path.includes("/stores/")) return "{{storeId}}";
  if (path.includes("/products/")) return "{{productId}}";
  if (path.includes("/variants/")) return "{{variantId}}";
  if (path.includes("/sub-categories/")) return "{{subCategoryId}}";
  if (path.includes("/addresses/")) return "{{addressId}}";
  if (path.includes("/drivers/")) return "{{driverId}}";
  if (path.includes("/orders/")) return "{{orderId}}";
  if (path.includes("/notifications/")) return "{{notificationId}}";
  if (path.includes("/categories/")) return "{{categoryId}}";
  if (path.includes("/banners/")) return "{{bannerId}}";
  if (path.includes("/delivery-zones/")) return "{{zoneId}}";
  if (path.includes("/delivery-areas/")) return "{{areaId}}";
  if (path.includes("/master-products/")) return "{{masterProductId}}";
  if (path.includes("/store-join-requests/")) return "{{joinRequestId}}";
  if (path.includes("/shipping-companies/")) return "{{shippingCompanyId}}";
  if (path.includes("/commission/claims/")) return "{{claimId}}";
  if (path.includes("/issues/")) return "{{issueId}}";
  if (path.includes("/customers/")) return "{{customerId}}";
  return "{{id}}";
}

function buildPostmanUrl(
  openApiPath: string,
  queryParams: OpenApiParameter[],
): PostmanRequestItem["request"]["url"] {
  const convertedPath = openApiPath.replace(/\{([^}]+)\}/g, (_match, name: string) =>
    pathParamToVariable(openApiPath, name),
  );
  const pathSegments = convertedPath.split("/").filter(Boolean);

  const forcedRequired = new Set(REQUIRED_QUERY_OVERRIDES[openApiPath] ?? []);
  const query: PostmanQueryParam[] = queryParams
    .filter((p) => p.in === "query")
    .map((p) => {
      const sample = generateSampleValue(p.schema, p.name);
      const value = sample === null || sample === undefined ? "" : String(sample);
      const isRequired = Boolean(p.required) || forcedRequired.has(p.name);
      return {
        key: p.name,
        value,
        disabled: !isRequired,
        ...(p.description ? { description: p.description } : {}),
      };
    });

  const activeQuery = query
    .filter((q) => !q.disabled)
    .map((q) => `${encodeURIComponent(q.key)}=${q.value}`)
    .join("&");

  return {
    raw: `{{baseUrl}}${convertedPath}${activeQuery ? `?${activeQuery}` : ""}`,
    host: ["{{baseUrl}}"],
    path: pathSegments,
    ...(query.length > 0 ? { query } : {}),
  };
}

function buildRequestBody(
  openApiPath: string,
  operation: OpenApiOperation,
  audience: PostmanAudience,
): { body?: PostmanRequestItem["request"]["body"]; headers: PostmanHeader[] } {
  const content = operation.requestBody?.content;
  if (!content) {
    return { headers: [] };
  }

  if (content["multipart/form-data"]) {
    const schema = content["multipart/form-data"].schema;
    const formdata: PostmanFormDataParam[] = [];
    const props = schema?.properties ?? {};
    for (const [key, propSchema] of Object.entries(props)) {
      const sample = generateSampleValue(propSchema, key);
      formdata.push({
        key,
        type: "text",
        value: sample === null || sample === undefined ? "" : String(sample),
      });
    }
    if (openApiPath === "/api/v1/store/products/{id}/images") {
      formdata.push({
        key: "images",
        type: "file",
        src: [],
        description: "Up to 5 product images (max 5MB each, compressed to WebP)",
      });
    } else if (openApiPath === "/api/v1/orders/{id}/issues") {
      formdata.push({
        key: "photo",
        type: "file",
        src: [],
        description: "Optional issue evidence photo (max 5MB, compressed to WebP)",
      });
    } else if (openApiPath === "/api/v1/customer/me") {
      formdata.push({
        key: "avatar",
        type: "file",
        src: [],
        description: "Optional customer profile photo (max 5MB, compressed to WebP)",
      });
    } else if (openApiPath === "/api/v1/driver/profile/photo") {
      formdata.push({
        key: "photo",
        type: "file",
        src: [],
        description: "Driver profile photo (max 5MB, compressed to WebP)",
      });
    }
    return {
      headers: [],
      body: { mode: "formdata", formdata },
    };
  }

  const jsonSchema = content["application/json"]?.schema;
  if (!jsonSchema) {
    return { headers: [] };
  }

  const sampleBody = generateSampleValue(jsonSchema);
  if (
    sampleBody &&
    typeof sampleBody === "object" &&
    !Array.isArray(sampleBody) &&
    (openApiPath.endsWith("/verify-pickup") || openApiPath.endsWith("/verify-return"))
  ) {
    (sampleBody as Record<string, unknown>).code = "1234";
  }
  if (
    audience === "driver" &&
    sampleBody &&
    typeof sampleBody === "object" &&
    !Array.isArray(sampleBody)
  ) {
    const obj = sampleBody as Record<string, unknown>;
    if (openApiPath === "/api/v1/auth/staff/login") {
      obj.phone = "{{driverPhone}}";
      obj.password = "{{driverPassword}}";
      obj.deviceLabel = "Samsung A55";
    } else if (openApiPath === "/api/v1/driver/password") {
      obj.currentPassword = "{{driverPassword}}";
    } else if (openApiPath === "/api/v1/driver/profile") {
      obj.name = "محمود السيد";
      obj.birthDate = "1998-05-14";
    } else if (openApiPath === "/api/v1/driver/orders/{parentOrderId}/fail-delivery") {
      obj.note = "العميل رفض استلام الطلب";
    }
  }
  return {
    headers: [{ key: "Content-Type", value: "application/json", type: "text" }],
    body: {
      mode: "raw",
      raw: JSON.stringify(sampleBody ?? {}, null, 2),
      options: { raw: { language: "json" } },
    },
  };
}

function shouldAttachTokenScript(path: string, audience: PostmanAudience): boolean {
  if (path === "/api/v1/auth/refresh") return true;
  if (audience === "customer") {
    return (
      path === "/api/v1/auth/customer/verify-otp" ||
      path === "/api/v1/auth/customer/register" ||
      path === "/api/v1/auth/customer/login" ||
      path === "/api/v1/auth/customer/google" ||
      path === "/api/v1/auth/customer/apple"
    );
  }
  return path === "/api/v1/auth/staff/login";
}

function buildVariables(audience: PostmanAudience, baseUrl: string): PostmanVariable[] {
  if (audience === "customer") {
    return [
      { key: "baseUrl", value: baseUrl, type: "string" },
      { key: "accessToken", value: "", type: "string" },
      { key: "refreshToken", value: "", type: "string" },
      { key: "registrationToken", value: "", type: "string" },
      { key: "storeId", value: "1", type: "string" },
      { key: "productId", value: "1", type: "string" },
      { key: "addressId", value: "1", type: "string" },
      { key: "itemId", value: "1", type: "string" },
      { key: "orderId", value: "1", type: "string" },
      { key: "notificationId", value: "1", type: "string" },
    ];
  }

  if (audience === "shipping-company") {
    return [
      { key: "baseUrl", value: baseUrl, type: "string" },
      { key: "accessToken", value: "", type: "string" },
      { key: "refreshToken", value: "", type: "string" },
      { key: "companyPhone", value: "01012345678", type: "string" },
      { key: "companyPassword", value: "01012345678", type: "string" },
      { key: "driverId", value: "1", type: "string" },
      { key: "orderId", value: "1", type: "string" },
      { key: "notificationId", value: "1", type: "string" },
    ];
  }

  if (audience === "driver") {
    return [
      { key: "baseUrl", value: baseUrl, type: "string" },
      { key: "accessToken", value: "", type: "string" },
      { key: "refreshToken", value: "", type: "string" },
      { key: "driverPhone", value: "01012345678", type: "string" },
      { key: "driverPassword", value: "01012345678", type: "string" },
      { key: "stopId", value: "1", type: "string" },
      { key: "parentOrderId", value: "1", type: "string" },
      { key: "notificationId", value: "1", type: "string" },
    ];
  }

  if (audience === "admin") {
    return [
      { key: "baseUrl", value: baseUrl, type: "string" },
      { key: "accessToken", value: "", type: "string" },
      { key: "refreshToken", value: "", type: "string" },
      { key: "adminPhone", value: "01000000000", type: "string" },
      { key: "adminPassword", value: "{{adminPassword}}", type: "string" },
      { key: "categoryId", value: "1", type: "string" },
      { key: "bannerId", value: "1", type: "string" },
      { key: "zoneId", value: "1", type: "string" },
      { key: "areaId", value: "1", type: "string" },
      { key: "masterProductId", value: "1", type: "string" },
      { key: "productId", value: "1", type: "string" },
      { key: "storeId", value: "1", type: "string" },
      { key: "joinRequestId", value: "1", type: "string" },
      { key: "shippingCompanyId", value: "1", type: "string" },
      { key: "driverId", value: "1", type: "string" },
      { key: "orderId", value: "1", type: "string" },
      { key: "stopId", value: "1", type: "string" },
      { key: "claimId", value: "1", type: "string" },
      { key: "issueId", value: "1", type: "string" },
      { key: "customerId", value: "1", type: "string" },
      { key: "notificationId", value: "1", type: "string" },
    ];
  }

  return [
    { key: "baseUrl", value: baseUrl, type: "string" },
    { key: "accessToken", value: "", type: "string" },
    { key: "refreshToken", value: "", type: "string" },
    { key: "storePhone", value: "01012345678", type: "string" },
    { key: "storePassword", value: "Store@123456", type: "string" },
    { key: "subCategoryId", value: "1", type: "string" },
    { key: "barcode", value: "6221000000001", type: "string" },
    { key: "productId", value: "1", type: "string" },
    { key: "variantId", value: "1", type: "string" },
    { key: "stopId", value: "1", type: "string" },
    { key: "notificationId", value: "1", type: "string" },
  ];
}

function buildResponseExamples(
  method: string,
  openApiPath: string,
  request: PostmanRequestItem["request"],
): PostmanResponseExample[] {
  const specs = ENDPOINT_RESPONSES[`${method.toUpperCase()} ${openApiPath}`];
  if (!specs) return [];
  return specs.map((spec) => ({
    name: spec.name,
    originalRequest: request,
    status: spec.statusText,
    code: spec.status,
    _postman_previewlanguage: "json",
    header: [{ key: "Content-Type", value: "application/json", type: "text" }],
    body: JSON.stringify(spec.body, null, 2),
  }));
}

function buildDescription(audience: PostmanAudience): string {
  const common = [
    `- Auto-generated live from the API's OpenAPI & Zod schemas (always up to date).`,
    `- Base URL: {{baseUrl}}`,
    `- Auth: Bearer {{accessToken}} (auto-saved on login / refresh requests).`,
    `- Currency: All monetary values are integer piasters (100 piasters = 1 EGP).`,
    `- Localization: Arabic-only \`name\` fields (no \`nameAr\` / \`nameEn\`).`,
    `- Digits: Numeric inputs (phones, OTPs, barcodes, dates, times, coordinates, IDs, quantities) accept Arabic-Indic (٠-٩), Extended Arabic-Indic (۰-۹), and ASCII digits.`,
    `- Service Coverage: GeoJSON-backed regions (Markaz Nabroh & Sersaq). Out-of-coverage coordinates return 400 \`LOCATION_OUT_OF_SUPPORT\`.`,
    `- Standard error format: { "error": { "code": "ERROR_CODE", "message": "Human message", "details": {} } }`,
  ];

  if (audience === "customer") {
    return [
      `Customer-only API collection for ${BRAND_NAME} mobile app (iOS / Android).`,
      "",
      ...common,
      `- Single-device: Customer accounts allow one active session at a time.`,
      `- Registration: verify-otp returns registrationToken for new emails; finish with POST /api/v1/auth/customer/register.`,
      `- Apple Sign-In: Displayed on Apple devices only by the frontend.`,
      `- Store change notifications: \`order:store_changed\` is sent to the customer only after a replacement store accepts the stop (never while the replacement stop is still awaiting confirmation).`,
    ].join("\n");
  }

  if (audience === "shipping-company") {
    return [
      `Shipping Company (shipping_company) API collection for ${BRAND_NAME} shipping dashboard / app.`,
      "",
      ...common,
      `- Multi-device: Shipping company accounts support concurrent devices. Use POST /api/v1/auth/logout-all (with password) to sign out other devices.`,
      `- Timezone: Date filters (from/to) and weekly commission summaries use Africa/Cairo.`,
      `- Driver accounts: Newly created drivers start with their phone number as the default password (\`hasDefaultPassword: true\`).`,
      `- Reassignment: Orders can only be reassigned while in \`driver_assigned\` or \`in_pickup\` before any stop is picked up (\`canReassign\`).`,
      `- Commission claims: The server calculates the full outstanding balance from the ledger; only one \`pending\` claim is allowed at a time.`,
    ].join("\n");
  }

  if (audience === "driver") {
    return [
      `Driver-only (driver) API collection for ${BRAND_NAME} driver mobile app.`,
      "",
      ...common,
      `- Single-device: Driver accounts allow one active session at a time.`,
      `- Customer info: Customer address and phone are visible immediately upon driver assignment across all active statuses (\`driver_assigned\`, \`in_pickup\`, \`out_for_delivery\`, \`returning\`).`,
      `- Arrival: 200m soft geofence check reveals the 4-digit pickup OTP (\`arrive\`) or return OTP (\`arrive-return\`).`,
    ].join("\n");
  }

  if (audience === "admin") {
    return [
      `Admin-only (admin) API collection for ${BRAND_NAME} operations dashboard.`,
      "",
      ...common,
      `- Single-device: Admin accounts allow one active session at a time.`,
      `- Scope: Platform settings, catalog moderation, stores, join requests, orders, returns, issues, shipping companies, and commission claims.`,
      `- Store SLA escalation: After \`storeSlaMinutes\` expire without a store response, the stop stays \`awaiting_store\` and \`admin:store_no_response\` is emitted only to active admins (on \`user:<adminId>\`, FCM push, and saved in \`notifications\`). Shipping companies never receive it. Use \`GET /api/v1/admin/stops/overdue\` to list overdue stops after refresh and \`POST /api/v1/admin/stops/{{stopId}}/reassign-store\` (allowed only after \`slaDeadlineAt <= now\`) to move the stop to the next matching store.`,
      `- Admin email alerts: Configure \`adminAlertEmails\` (up to 20 deduplicated lowercase addresses) and \`adminAlertEmailEvents\` via \`GET/PATCH /api/v1/admin/settings\`. Both fields are admin-only and hidden from \`shipping_company\` and customer endpoints.`,
    ].join("\n");
  }

  return [
    `Store-only (store_user) API collection for ${BRAND_NAME} store app / dashboard.`,
    "",
    ...common,
    `- Multi-device: Store accounts support concurrent devices. Use POST /api/v1/auth/logout-all (with password) to sign out other devices.`,
    `- Timezone: Working hours and return date filters (from/to) use Africa/Cairo.`,
    `- Password reset/change does not revoke other sessions automatically.`,
    `- Order privacy: Store responses only expose this store's own stop amounts (on \`stop\`). \`parentOrder\`/\`order\`/\`updatedParent\` never return \`totalCustomerDuePiasters\`, parent subtotals, delivery fees, debt, \`stopsCount\`, platform commission, \`sequenceOrder\`, \`replacementAttempt\`, \`replacedFromStoreName\`, \`allPickedUp\`, \`addressSnapshot\`, \`customerId\`, or \`idempotency*\` fields. Item \`notes\` are also excluded from store responses.`,
    `- Realtime stop reassignment event: \`store:stop_reassigned\` is emitted (with FCM push + saved in-app notification) to \`store:<storeId>\` when an admin reassigns or drops an unresponsive stop, with payload \`{ stopId, stopCode, parentOrderId, orderNumber, reason, replaced }\`.`,
  ].join("\n");
}

function normalizeMethodAndPath(
  path: string,
  method: string,
  operation: OpenApiOperation,
  audience: PostmanAudience,
): PostmanRequestItem {
  const isSecured = Array.isArray(operation.security) && operation.security.length > 0;
  const { body, headers } = buildRequestBody(path, operation, audience);
  const url = buildPostmanUrl(path, operation.parameters ?? []);
  const request: PostmanRequestItem["request"] = {
    ...(isSecured ? {} : { auth: { type: "noauth" } }),
    method: method.toUpperCase(),
    header: headers,
    url,
    ...(body ? { body } : {}),
    ...(operation.summary ? { description: operation.summary } : {}),
  };

  const item: PostmanRequestItem = {
    name: operation.summary ?? `${method.toUpperCase()} ${path}`,
    request,
    response: buildResponseExamples(method, path, request),
  };

  if (shouldAttachTokenScript(path, audience)) {
    item.event = [
      {
        listen: "test",
        script: {
          type: "text/javascript",
          exec: AUTO_SAVE_TOKENS_SCRIPT,
        },
      },
    ];
  }

  return item;
}

/**
 * Generates a Postman Collection v2.1.0 JSON document directly from the live OpenAPI
 * specification so Customer and Store collections stay continuously in sync with the code.
 */
export function buildPostmanCollection(
  audience: PostmanAudience,
  options?: { baseUrl?: string; spec?: OpenApiSpec },
): PostmanCollection {
  const spec = options?.spec ?? buildOpenApiSpec();
  const baseUrl = (options?.baseUrl ?? "http://localhost:4000").replace(/\/+$/, "");
  const folderOrder =
    audience === "customer"
      ? CUSTOMER_FOLDER_ORDER
      : audience === "store"
        ? STORE_FOLDER_ORDER
        : audience === "shipping-company"
          ? SHIPPING_COMPANY_FOLDER_ORDER
          : audience === "driver"
            ? DRIVER_FOLDER_ORDER
            : ADMIN_FOLDER_ORDER;
  const folderMap = new Map<string, PostmanRequestItem[]>(
    folderOrder.map((name) => [name, []]),
  );

  for (const [path, pathItem] of Object.entries(spec.paths ?? {})) {
    if (!pathItem) continue;
    for (const method of HTTP_METHODS) {
      const operation = (pathItem as Record<string, OpenApiOperation | undefined>)[method];
      if (!operation) continue;
      const tag = operation.tags?.[0] ?? "";
      const folderName =
        audience === "customer"
          ? resolveCustomerFolder(path, tag)
          : audience === "store"
            ? resolveStoreFolder(path, tag)
            : audience === "shipping-company"
              ? resolveShippingCompanyFolder(path, tag)
              : audience === "driver"
                ? resolveDriverFolder(path, tag)
                : resolveAdminFolder(path, tag);
      if (!folderName) continue;

      const list = folderMap.get(folderName) ?? [];
      list.push(normalizeMethodAndPath(path, method, operation, audience));
      folderMap.set(folderName, list);
    }
  }

  return {
    info: {
      _postman_id:
        audience === "customer"
          ? "6792db43-a71a-4e78-84e0-dd416bbf91fd"
          : audience === "store"
            ? "2801670f-d8cc-4291-b45a-129b4a40de8b"
            : audience === "shipping-company"
              ? "9b4f3e2c-7d14-4c8b-a6f2-51e8d3c904ab"
              : audience === "driver"
                ? "c4f1d8e2-3a90-4b7d-9e12-6f5a8c2d7b10"
                : "e8a2b4c6-7d1f-4e3a-8b9c-0d2e4f6a8b22",
      name:
        audience === "customer"
          ? `${BRAND_NAME} — Customer Mobile API`
          : audience === "store"
            ? `${BRAND_NAME} — Store API`
            : audience === "shipping-company"
              ? `${BRAND_NAME} — Shipping Company API`
              : audience === "driver"
                ? `${BRAND_NAME} — Driver API`
                : `${BRAND_NAME} — Admin API`,
      description: buildDescription(audience),
      schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
    },
    auth: {
      type: "bearer",
      bearer: [{ key: "token", value: "{{accessToken}}", type: "string" }],
    },
    variable: buildVariables(audience, baseUrl),
    item: folderOrder
      .map((name) => ({
        name,
        item: folderMap.get(name) ?? [],
      }))
      .filter((folder) => folder.item.length > 0),
  };
}
