import { BRAND_NAME, BRAND_NAME_AR, ORDER_NUMBER_PREFIX } from "../config/constants.ts";
import {
  getFolderOrder,
  resolveAudienceFolder,
  type ApiAudience,
  type PostmanAudience,
} from "./audiences.ts";
import {
  generateSampleValue,
  resolveResponseExample,
  type JsonSchema,
} from "./example-generator.ts";
import { buildOpenApiSpec, type OpenApiSpec } from "./openapi.ts";
import { ENDPOINT_RESPONSES } from "./responses/index.ts";

export type { ApiAudience, PostmanAudience };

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
    body: JSON.stringify(resolveResponseExample(spec), null, 2),
  }));
}

function buildDescription(audience: PostmanAudience): string {
  const common = [
    `- Auto-generated live from the API's OpenAPI & Zod schemas (always up to date).`,
    `- TypeScript Codegen (Next.js / React Native): OpenAPI JSON at \`/docs/openapi/${audience}.json\` (full spec: \`/docs/openapi.json\`).`,
    `- Base URL: {{baseUrl}}`,
    `- Auth: Bearer {{accessToken}} (auto-saved on login / refresh requests).`,
    `- Brand & Naming: Use Arabic brand "${BRAND_NAME_AR}" (\`brandNameAr\`) in Arabic UI/messages/notifications and English brand "${BRAND_NAME}" (\`brandName\`) in English UI/messages (if any). Order numbers use prefix \`${ORDER_NUMBER_PREFIX}-\` (e.g. \`${ORDER_NUMBER_PREFIX}-482910\`). Android urgent FCM channel ID: \`engzz_urgent_alerts\`.`,
    `- Public App Settings (Breaking Change): \`GET /api/v1/customer/app-settings\` was removed and moved to \`GET /api/v1/app-settings\` (public, no auth, shared across all apps/roles). It now returns \`brandName\` ("${BRAND_NAME}") and \`brandNameAr\` ("${BRAND_NAME_AR}") alongside support contacts, terms URL, minimum order, and delivery time settings.`,
    `- Currency: All monetary values are integer piasters (100 piasters = 1 EGP).`,
    `- Localization & API Messages (Egyptian Arabic): Arabic-only \`name\` fields (no \`nameAr\` / \`nameEn\`). All user-facing API messages (\`message\`, \`error.message\`, \`error.details.fieldErrors\`, \`error.details.formErrors\`, and notification titles/bodies) are returned ready-to-display in friendly Egyptian Arabic. Render \`error.message\` and field-level \`error.details.fieldErrors\` directly in the UI instead of overriding them with hardcoded MSA fallbacks.`,
    `- Digits: Numeric inputs (phones, OTPs, barcodes, dates, times, coordinates, IDs, quantities) accept Arabic-Indic (٠-٩), Extended Arabic-Indic (۰-۹), and ASCII digits.`,
    `- Service Coverage: GeoJSON-backed regions (Markaz Nabroh & Sersaq). Out-of-coverage coordinates return 400 \`LOCATION_OUT_OF_SUPPORT\`.`,
    `- Standard error format: { "error": { "code": "ERROR_CODE", "message": "Egyptian Arabic user message", "details": { "formErrors": [], "fieldErrors": {} } } }`,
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
  const folderOrder = getFolderOrder(audience);
  const folderMap = new Map<string, PostmanRequestItem[]>(
    folderOrder.map((name) => [name, []]),
  );

  for (const [path, pathItem] of Object.entries(spec.paths ?? {})) {
    if (!pathItem) continue;
    for (const method of HTTP_METHODS) {
      const operation = (pathItem as Record<string, OpenApiOperation | undefined>)[method];
      if (!operation) continue;
      const tag = operation.tags?.[0] ?? "";
      const folderName = resolveAudienceFolder(audience, path, tag);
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
