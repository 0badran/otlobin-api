import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { resolveResponseExample } from "../src/docs/example-generator.ts";
import { buildAudienceOpenApiSpec, buildOpenApiSpec } from "../src/docs/openapi.ts";
import { buildPostmanCollection, type PostmanAudience } from "../src/docs/postman.ts";
import { ENDPOINT_RESPONSES } from "../src/docs/responses/index.ts";

const ALL_AUDIENCES: readonly PostmanAudience[] = [
  "shipping-company",
  "customer",
  "store",
  "driver",
  "admin",
];

const HTTP_METHODS = ["get", "post", "put", "patch", "delete"] as const;

const MODULE_MOUNT_PREFIXES: Array<{ file: string; prefix: string }> = [
  { file: "src/modules/system/app-settings.routes.ts", prefix: "/api/v1" },
  { file: "src/modules/auth/auth.routes.ts", prefix: "/api/v1/auth" },
  { file: "src/modules/customer/addresses.routes.ts", prefix: "/api/v1/customer" },
  { file: "src/modules/customer/catalog.routes.ts", prefix: "/api/v1/customer" },
  { file: "src/modules/customer/issues.routes.ts", prefix: "/api/v1/customer" },
  { file: "src/modules/customer/profile.routes.ts", prefix: "/api/v1/customer" },
  { file: "src/modules/cart/cart.routes.ts", prefix: "/api/v1/cart" },
  { file: "src/modules/orders/orders.routes.ts", prefix: "/api/v1/orders" },
  { file: "src/modules/orders/order-feedback.routes.ts", prefix: "/api/v1/orders" },
  { file: "src/modules/notifications/notifications.routes.ts", prefix: "/api/v1/notifications" },
  { file: "src/modules/store/store-profile.routes.ts", prefix: "/api/v1/store" },
  { file: "src/modules/store/store-catalog.routes.ts", prefix: "/api/v1/store" },
  { file: "src/modules/store/store-stops.routes.ts", prefix: "/api/v1/store" },
  { file: "src/modules/driver/driver.routes.ts", prefix: "/api/v1/driver" },
  { file: "src/modules/shipping-company/shipping-company.routes.ts", prefix: "/api/v1/shipping-company" },
  { file: "src/modules/geo/geo.routes.ts", prefix: "/api/v1/geo" },
  { file: "src/modules/admin/admin-config.routes.ts", prefix: "/api/v1/admin" },
  { file: "src/modules/admin/admin-catalog.routes.ts", prefix: "/api/v1/admin" },
  { file: "src/modules/admin/admin-operations.routes.ts", prefix: "/api/v1/admin" },
];

function collectExpressRouteKeys(): Set<string> {
  const keys = new Set<string>(["GET /health"]);
  const routePattern =
    /\b[a-zA-Z0-9_]*(?:Router|Routes|router)\.(get|post|put|patch|delete)\(\s*"([^"]+)"/g;

  for (const { file, prefix } of MODULE_MOUNT_PREFIXES) {
    const content = fs.readFileSync(path.resolve(process.cwd(), file), "utf8");
    for (const match of content.matchAll(routePattern)) {
      const method = match[1].toUpperCase();
      const rawSubPath = match[2];
      const joined = `${prefix}${rawSubPath}`.replace(/\/+/g, "/").replace(/\/$/, "") || "/";
      const normalized = joined.replace(/:([a-zA-Z0-9_]+)/g, "{$1}");
      keys.add(`${method} ${normalized}`);
    }
  }
  return keys;
}

function collectOpenApiRouteKeys(): Set<string> {
  const spec = buildOpenApiSpec();
  const keys = new Set<string>();
  for (const [p, item] of Object.entries(spec.paths ?? {})) {
    if (!item) continue;
    for (const method of HTTP_METHODS) {
      if ((item as Record<string, unknown>)[method]) {
        keys.add(`${method.toUpperCase()} ${p}`);
      }
    }
  }
  return keys;
}

function isUntypedFallbackSchema(schema: Record<string, unknown> | undefined): boolean {
  if (!schema) return true;
  const hasStructuredKeys =
    Boolean(schema.properties) ||
    Boolean(schema.oneOf) ||
    Boolean(schema.anyOf) ||
    Boolean(schema.allOf) ||
    Boolean(schema.$ref) ||
    Boolean(schema.items);
  return schema.type === "object" && !hasStructuredKeys;
}

describe("API docs contracts (OpenAPI + Postman Single Source of Truth)", () => {
  it("documents every Express route in OpenAPI (166/166)", () => {
    const expressRoutes = collectExpressRouteKeys();
    const openApiRoutes = collectOpenApiRouteKeys();

    const missingFromOpenApi = [...expressRoutes].filter((r) => !openApiRoutes.has(r));
    const extraInOpenApi = [...openApiRoutes].filter((r) => !expressRoutes.has(r));

    assert.deepEqual(missingFromOpenApi, [], `Routes missing from OpenAPI: ${missingFromOpenApi.join(", ")}`);
    assert.deepEqual(extraInOpenApi, [], `Extra stale routes in OpenAPI: ${extraInOpenApi.join(", ")}`);
    assert.equal(openApiRoutes.size, 166);
  });

  it("gives every OpenAPI operation a real typed 2xx response schema and ErrorResponse refs", () => {
    const spec = buildOpenApiSpec();
    assert.ok(spec.components?.schemas?.ErrorResponse, "Missing ErrorResponse component schema");

    for (const [p, item] of Object.entries(spec.paths ?? {})) {
      if (!item) continue;
      for (const method of HTTP_METHODS) {
        const operation = (item as Record<string, Record<string, unknown> | undefined>)[method];
        if (!operation) continue;
        const responses = operation.responses as Record<string, Record<string, unknown>> | undefined;
        assert.ok(responses, `Missing responses for ${method.toUpperCase()} ${p}`);

        const okKey = Object.keys(responses).find((code) => /^2\d\d$/.test(code));
        assert.ok(okKey, `Missing 2xx response for ${method.toUpperCase()} ${p}`);

        const okContent = (responses[okKey].content as Record<string, Record<string, unknown>> | undefined)?.[
          "application/json"
        ];
        assert.ok(okContent, `Missing JSON content for ${okKey} on ${method.toUpperCase()} ${p}`);
        assert.equal(
          isUntypedFallbackSchema(okContent.schema as Record<string, unknown> | undefined),
          false,
          `Untyped fallback response schema on ${method.toUpperCase()} ${p}`,
        );
        assert.ok(
          okContent.example !== undefined || okContent.examples !== undefined,
          `Missing OpenAPI example(s) on ${method.toUpperCase()} ${p}`,
        );
      }
    }
  });

  it("provides at least one saved response example on every request across all 5 Postman collections", () => {
    for (const audience of ALL_AUDIENCES) {
      const col = buildPostmanCollection(audience);
      const requests = col.item.flatMap((folder) => folder.item);
      assert.ok(requests.length > 0, `Empty collection for ${audience}`);

      const missing = requests.filter((req) => req.response.length === 0).map((req) => req.name);
      assert.deepEqual(
        missing,
        [],
        `${audience} collection has requests missing saved examples: ${missing.join(", ")}`,
      );
    }
  });

  it("validates every saved example body against its strict Zod response schema", () => {
    const openApiRoutes = collectOpenApiRouteKeys();
    const responseKeys = Object.keys(ENDPOINT_RESPONSES);

    const staleKeys = responseKeys.filter((k) => !openApiRoutes.has(k));
    assert.deepEqual(staleKeys, [], `Stale keys in ENDPOINT_RESPONSES: ${staleKeys.join(", ")}`);

    for (const key of openApiRoutes) {
      const variants = ENDPOINT_RESPONSES[key];
      assert.ok(variants && variants.length > 0, `Missing ENDPOINT_RESPONSES entry for ${key}`);
      for (const variant of variants) {
        const resolvedBody = resolveResponseExample(variant);
        const parsed = variant.schema.safeParse(resolvedBody);
        assert.equal(
          parsed.success,
          true,
          `Schema mismatch for ${key} [${variant.name}]: ${parsed.success ? "" : JSON.stringify(parsed.error.issues)}`,
        );
      }
    }
  });

  it("assigns unique operationIds and builds isolated per-audience OpenAPI specs", () => {
    const fullSpec = buildOpenApiSpec();
    const seenOperationIds = new Set<string>();

    for (const [p, item] of Object.entries(fullSpec.paths ?? {})) {
      if (!item) continue;
      const expectedPathParams = [...p.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]);
      for (const method of HTTP_METHODS) {
        const operation = (
          item as unknown as Record<
            string,
            | {
                operationId?: string;
                parameters?: Array<{ name: string; in: string; required?: boolean }>;
              }
            | undefined
          >
        )[method];
        if (!operation) continue;
        assert.ok(
          operation.operationId && operation.operationId.length > 0,
          `Missing operationId on ${method.toUpperCase()} ${p}`,
        );
        assert.equal(
          seenOperationIds.has(operation.operationId),
          false,
          `Duplicate operationId "${operation.operationId}" on ${method.toUpperCase()} ${p}`,
        );
        seenOperationIds.add(operation.operationId);

        const params = operation.parameters ?? [];
        for (const paramName of expectedPathParams) {
          const matchedParam = params.find(
            (param: { name: string; in: string; required?: boolean }) =>
              param.in === "path" && param.name === paramName,
          );
          assert.ok(
            matchedParam && matchedParam.required === true,
            `Missing required path parameter "${paramName}" on ${method.toUpperCase()} ${p}`,
          );
        }
      }
    }

    const cancelOp = (
      fullSpec.paths?.["/api/v1/orders/{id}/cancel"] as
        | { post?: { requestBody?: { required?: boolean; content?: Record<string, unknown> } } }
        | undefined
    )?.post;
    assert.ok(
      cancelOp?.requestBody?.content?.["application/json"],
      "Missing requestBody on POST /api/v1/orders/{id}/cancel",
    );

    for (const audience of ALL_AUDIENCES) {
      const audienceSpec = buildAudienceOpenApiSpec(audience, fullSpec);
      assert.equal(audienceSpec.openapi, "3.0.3");
      const paths = Object.keys(audienceSpec.paths ?? {});
      assert.ok(paths.includes("/health"), `${audience} spec missing /health`);
      assert.ok(paths.includes("/api/v1/app-settings"), `${audience} spec missing /api/v1/app-settings`);

      if (audience === "customer" || audience === "store" || audience === "driver" || audience === "shipping-company") {
        assert.equal(
          paths.some((p) => p.startsWith("/api/v1/admin/")),
          false,
          `Admin route leaked into ${audience} OpenAPI spec`,
        );
      }
    }
  });

  it("keeps all documented examples sanitized without real JWTs or secrets", () => {
    const realJwtPattern = /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/;
    const secretPattern = /(BEGIN (?:RSA )?PRIVATE KEY|AIza[0-9A-Za-z_-]{20,}|ghp_[A-Za-z0-9]{20,})/;

    for (const [key, variants] of Object.entries(ENDPOINT_RESPONSES)) {
      for (const variant of variants) {
        const serialized = JSON.stringify(resolveResponseExample(variant));
        assert.equal(
          realJwtPattern.test(serialized),
          false,
          `Real JWT pattern found in ${key} [${variant.name}]`,
        );
        assert.equal(
          secretPattern.test(serialized),
          false,
          `Secret pattern found in ${key} [${variant.name}]`,
        );
      }
    }
  });
});
