import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createApp } from "../src/app.ts";
import { buildPostmanCollection, type PostmanCollection } from "../src/docs/postman.ts";

function flattenRequests(collection: PostmanCollection) {
  return collection.item.flatMap((folder) => folder.item);
}

function getPaths(collection: PostmanCollection) {
  return flattenRequests(collection).map((req) => {
    const rawPath = req.request.url.path.join("/");
    return `${req.request.method} /${rawPath}`;
  });
}

describe("dynamic Postman collection generator", () => {
  it("builds valid Postman v2.1 collections for all 5 audiences", () => {
    for (const audience of [
      "customer",
      "store",
      "shipping-company",
      "driver",
      "admin",
    ] as const) {
      const col = buildPostmanCollection(audience, {
        baseUrl: "https://api.engzz.site/",
      });

      assert.equal(
        col.info.schema,
        "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
      );
      assert.equal(col.auth.type, "bearer");
      assert.equal(
        col.variable.find((v) => v.key === "baseUrl")?.value,
        "https://api.engzz.site",
      );
      assert.ok(col.item.length > 0);
      assert.ok(flattenRequests(col).length > 0);
    }
  });

  it("never leaks routes belonging to other roles", () => {
    for (const audience of ["customer", "store"] as const) {
      const paths = getPaths(buildPostmanCollection(audience));
      for (const entry of paths) {
        assert.ok(!entry.includes("/api/v1/admin/"), `Leaked admin route: ${entry}`);
        assert.ok(!entry.includes("/api/v1/driver/"), `Leaked driver route: ${entry}`);
        assert.ok(
          !entry.includes("/api/v1/shipping-company/"),
          `Leaked shipping-company route: ${entry}`,
        );
      }
    }

    const shippingPaths = getPaths(buildPostmanCollection("shipping-company"));
    for (const entry of shippingPaths) {
      assert.ok(!entry.includes("/api/v1/admin/"), `Leaked admin route in shipping: ${entry}`);
      assert.ok(!entry.includes("/api/v1/driver/"), `Leaked driver route in shipping: ${entry}`);
      assert.ok(!entry.includes("/api/v1/store/"), `Leaked store route in shipping: ${entry}`);
      assert.ok(!entry.includes("/api/v1/customer/"), `Leaked customer route in shipping: ${entry}`);
    }

    const driverPaths = getPaths(buildPostmanCollection("driver"));
    for (const entry of driverPaths) {
      assert.ok(!entry.includes("/api/v1/admin/"), `Leaked admin route in driver: ${entry}`);
      assert.ok(!entry.includes("/api/v1/store/"), `Leaked store route in driver: ${entry}`);
      assert.ok(!entry.includes("/api/v1/customer/"), `Leaked customer route in driver: ${entry}`);
      assert.ok(
        !entry.includes("/api/v1/shipping-company/"),
        `Leaked shipping-company route in driver: ${entry}`,
      );
      assert.ok(!entry.includes("/api/v1/auth/logout-all"), `logout-all leaked to driver: ${entry}`);
    }

    const adminPaths = getPaths(buildPostmanCollection("admin"));
    assert.ok(adminPaths.includes("GET /api/v1/admin/master-products/drafts"));
    assert.ok(adminPaths.includes("PATCH /api/v1/admin/master-products/{{masterProductId}}"));
    assert.ok(adminPaths.includes("POST /api/v1/admin/master-products/{{masterProductId}}/reject"));
    assert.ok(adminPaths.includes("DELETE /api/v1/admin/master-products/{{masterProductId}}"));
    assert.ok(adminPaths.includes("POST /api/v1/admin/master-products/{{masterProductId}}/merge"));
    assert.ok(adminPaths.includes("GET /api/v1/admin/stops/overdue"));
    assert.ok(adminPaths.includes("POST /api/v1/admin/stops/{{stopId}}/reassign-store"));
    assert.ok(!adminPaths.includes("POST /api/v1/auth/logout-all"));
  });

  it("keeps customer collection synced with latest GeoJSON, Arabic-only & auth changes", () => {
    const col = buildPostmanCollection("customer");
    const paths = getPaths(col);

    assert.ok(paths.includes("GET /api/v1/geo/check"));
    assert.ok(paths.includes("GET /api/v1/geo/reverse"));
    assert.ok(!paths.includes("GET /api/v1/geo/governorates"));
    assert.ok(paths.includes("GET /api/v1/customer/home"));
    assert.ok(paths.includes("POST /api/v1/orders/checkout"));
    assert.ok(paths.includes("GET /api/v1/notifications"));
    assert.ok(!paths.includes("POST /api/v1/auth/staff/login"));
    assert.ok(!paths.includes("POST /api/v1/auth/logout-all"));

    const createAddress = flattenRequests(col).find(
      (r) =>
        r.request.method === "POST" &&
        r.request.url.raw.endsWith("/api/v1/customer/addresses"),
    );
    assert.ok(createAddress?.request.body?.mode === "raw");
    const createAddressBody = JSON.parse(createAddress.request.body.raw) as Record<string, unknown>;
    assert.equal("areaId" in createAddressBody, false);
    assert.ok("lat" in createAddressBody);
    assert.ok("lng" in createAddressBody);

    const geoCheck = flattenRequests(col).find((r) =>
      r.request.url.raw.includes("/api/v1/geo/check"),
    );
    assert.ok(geoCheck);
    assert.equal(geoCheck.request.auth?.type, "noauth");
    assert.equal(geoCheck.request.url.query?.find((q) => q.key === "lat")?.disabled, false);
    assert.equal(geoCheck.request.url.query?.find((q) => q.key === "lng")?.disabled, false);

    const login = flattenRequests(col).find((r) =>
      r.request.url.raw.endsWith("/api/v1/auth/customer/login"),
    );
    assert.ok(login?.event?.some((e) => e.listen === "test"));
  });

  it("keeps store collection synced with latest store routes, Arabic-only name & image upload", () => {
    const col = buildPostmanCollection("store");
    const paths = getPaths(col);

    assert.ok(paths.includes("POST /api/v1/auth/staff/login"));
    assert.ok(paths.includes("POST /api/v1/auth/logout-all"));
    assert.ok(paths.includes("POST /api/v1/store/join-requests"));
    assert.ok(paths.includes("PATCH /api/v1/store/me/password"));
    assert.ok(paths.includes("GET /api/v1/store/products/archived"));
    assert.ok(paths.includes("POST /api/v1/store/products/{{productId}}/restore"));
    assert.ok(paths.includes("PATCH /api/v1/store/sub-categories/{{subCategoryId}}"));
    assert.ok(paths.includes("DELETE /api/v1/store/sub-categories/{{subCategoryId}}"));
    assert.ok(!paths.includes("POST /api/v1/auth/customer/login"));

    const createProduct = flattenRequests(col).find(
      (r) => r.request.method === "POST" && r.request.url.raw.endsWith("/api/v1/store/products"),
    );
    assert.ok(createProduct?.request.body?.mode === "raw");
    const productBody = JSON.parse(createProduct.request.body.raw) as Record<string, unknown>;
    assert.ok("name" in productBody);
    assert.ok("existingImageUrl" in productBody);
    assert.ok(!("nameAr" in productBody));
    assert.ok(!("nameEn" in productBody));
    const variants = productBody.variants as Array<Record<string, unknown>>;
    assert.equal(variants[0]?.label, "عبوة 1 كجم");

    const uploadImages = flattenRequests(col).find(
      (r) => r.request.method === "POST" && r.request.url.raw.endsWith("/images"),
    );
    assert.ok(uploadImages?.request.body?.mode === "formdata");
    assert.ok(
      uploadImages.request.body.formdata.some((f) => f.key === "images" && f.type === "file"),
    );

    const createSubCat = flattenRequests(col).find(
      (r) =>
        r.request.method === "POST" &&
        r.request.url.raw.endsWith("/api/v1/store/sub-categories"),
    );
    assert.ok(createSubCat?.request.body?.mode === "raw");
    const subCatBody = JSON.parse(createSubCat.request.body.raw) as Record<string, unknown>;
    assert.ok("name" in subCatBody);
    assert.ok(!("nameAr" in subCatBody));
    assert.ok(!("nameEn" in subCatBody));

    const deactivateToken = flattenRequests(col).find(
      (r) =>
        r.request.method === "DELETE" &&
        r.request.url.raw.endsWith("/api/v1/auth/device-tokens"),
    );
    assert.ok(deactivateToken?.request.body?.mode === "raw");
    assert.ok("token" in JSON.parse(deactivateToken.request.body.raw));

    const toggleAvail = flattenRequests(col).find(
      (r) =>
        r.request.method === "PATCH" &&
        r.request.url.raw.endsWith("/availability"),
    );
    assert.ok(toggleAvail?.request.body?.mode === "raw");
    assert.equal(typeof JSON.parse(toggleAvail.request.body.raw).isAvailable, "boolean");

    for (const suffix of ["/verify-pickup", "/verify-return"]) {
      const otpReq = flattenRequests(col).find(
        (r) => r.request.method === "POST" && r.request.url.raw.endsWith(suffix),
      );
      assert.ok(otpReq?.request.body?.mode === "raw", `Missing body on ${suffix}`);
      assert.equal(JSON.parse(otpReq.request.body.raw).code, "1234");
    }

    const storeAlwaysForbiddenResponseFields = [
      "totalCustomerDuePiasters",
      "totalDriverPayStoresPiasters",
      "totalPlatformCommissionPiasters",
      "baseDeliveryFeePiasters",
      "extraStopsFeePiasters",
      "appliedDebtPiasters",
      "stopsCount",
      "sequenceOrder",
      "replacementAttempt",
      "replacedFromStoreName",
      "adminSlaNotifiedAt",
      "allPickedUp",
      "addressSnapshot",
      "nameAr",
      "nameEn",
    ];
    const storeRequests = flattenRequests(col);
    assert.ok(storeRequests.length >= 38, "Expected full store collection");
    for (const removedSuffix of ["/report-shortage", "/emergency-cancel"]) {
      assert.equal(
        storeRequests.some((r) => r.request.url.raw.endsWith(removedSuffix)),
        false,
        `Store collection must not include removed endpoint: ${removedSuffix}`,
      );
    }
    for (const req of storeRequests) {
      assert.ok(req.response.length >= 1, `Missing response example on store request: ${req.name}`);
      const isStopRoute = req.request.url.raw.includes("/api/v1/store/stops");
      for (const resp of req.response) {
        for (const field of storeAlwaysForbiddenResponseFields) {
          assert.equal(
            resp.body.includes(`"${field}"`),
            false,
            `Store response example "${req.name} / ${resp.name}" leaked forbidden field: ${field}`,
          );
        }
        // Order item notes are excluded from store stops; join-requests carries the store owner's own notes.
        if (isStopRoute) {
          assert.equal(
            resp.body.includes('"notes"'),
            false,
            `Store stop response example "${req.name} / ${resp.name}" leaked forbidden field: notes`,
          );
        }
      }
    }
  });

  it("registers /docs/postman/{customer,store,shipping-company,driver,admin} before Swagger UI /docs middleware", () => {
    const app = createApp();
    const stack = (app as unknown as { router: { stack: Array<{ route?: { path: string } }> } })
      .router.stack;

    const swaggerIdx = stack.findIndex(
      (layer) =>
        (!layer.route && String((layer as { regexp?: unknown }).regexp ?? "").includes("docs")) ||
        (!layer.route && (layer as { name?: string }).name === "swaggerInitFn"),
    );
    assert.ok(swaggerIdx >= 0, "Missing Swagger UI middleware");

    const fullOpenApiIdx = stack.findIndex((layer) => layer.route?.path === "/docs/openapi.json");
    assert.ok(fullOpenApiIdx >= 0, "Missing /docs/openapi.json route");
    assert.ok(fullOpenApiIdx < swaggerIdx, "/docs/openapi.json must be registered before /docs");

    for (const audience of ["customer", "store", "shipping-company", "driver", "admin"] as const) {
      const openApiPath = `/docs/openapi/${audience}.json`;
      const openApiIdx = stack.findIndex((layer) => layer.route?.path === openApiPath);
      assert.ok(openApiIdx >= 0, `Missing ${openApiPath} route`);
      assert.ok(openApiIdx < swaggerIdx, `${openApiPath} must be registered before /docs`);

      const routePath = `/docs/postman/${audience}`;
      const idx = stack.findIndex((layer) => layer.route?.path === routePath);
      assert.ok(idx >= 0, `Missing ${routePath} route`);
      assert.ok(idx < swaggerIdx, `${routePath} must be registered before /docs`);
    }
  });
});
