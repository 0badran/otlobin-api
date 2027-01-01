import {
  OpenApiGeneratorV3,
  OpenAPIRegistry,
  extendZodWithOpenApi,
} from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { BRAND_NAME } from "../config/constants.ts";
import { resolveAudienceFolder, type ApiAudience } from "./audiences.ts";
import { resolveResponseExample } from "./example-generator.ts";
import { ENDPOINT_RESPONSES } from "./responses/index.ts";
import { apiErrorResponseSchema } from "./responses/shared.responses.ts";
import type { ResponseVariantSpec } from "./responses/types.ts";
import {
  adminOverdueStopsQuerySchema,
  approveMasterBody,
  approveStoreJoinRequestBody,
  areaBody,
  banCustomerBody,
  bannerPatchBody,
  categoryBody,
  codBlockBody,
  createStoreBody,
  emergencyCancelStopBody,
  importMasterBody,
  masterProductBody,
  mergeMasterBody,
  patchMasterBody,
  productCommissionBody,
  productFeaturedBody,
  promoteMasterBody,
  reassignDriverBody,
  reassignStopStoreBody,
  rejectClaimBody,
  rejectMasterBody,
  rejectStoreJoinRequestBody,
  settingsPatchBody,
  updateIssueBody,
  updateStoreAdminBody,
  zoneBody,
} from "../modules/admin/admin.schema.ts";
import {
  appleLoginBody,
  customerLoginBody,
  customerRegisterBody,
  deviceTokenBody,
  googleLoginBody,
  logoutAllBody,
  refreshBody,
  sendOtpBody,
  staffLoginBody,
  verifyOtpBody,
} from "../modules/auth/auth.schema.ts";
import { addCartItemBody, getCartQuery, updateCartItemBody } from "../modules/cart/cart.schema.ts";
import {
  assignDriverBody,
  availableOrdersQuerySchema,
  commissionClaimListQuerySchema,
  companyDriversQuerySchema,
  companyOrdersQuerySchema,
  companyPasswordBody,
  companyStatsQuerySchema,
  createCompanyDriverBody,
  submitCommissionClaimBody,
  updateCompanyAddressBody,
  updateCompanyDriverBody,
} from "../modules/shipping-company/shipping-company.schema.ts";
import {
  addressBody,
  addressPatchBody,
  closeAccountBody,
  customerPasswordBody,
  customerProfilePatchBody,
  emailChangeRequestBody,
  emailChangeVerifyBody,
  globalSearchQuery,
  homeQuery,
  listStoresQuery,
  optionalCoordsQuery,
  storeProductsQuery,
} from "../modules/customer/customer.schema.ts";
import {
  driverLocationBody,
  driverPasswordBody,
  driverProfileBody,
  failDeliveryBody,
} from "../modules/driver/driver.schema.ts";
import { coordinatesQuery, reverseGeocodeQuery } from "../modules/geo/geo.schema.ts";
import { notificationsQuery } from "../modules/notifications/notifications.schema.ts";
import {
  cancelOrderBody,
  checkoutBody,
  createIssueBody,
  listOrdersQuery,
  rateOrderBody,
} from "../modules/orders/orders.schema.ts";
import {
  acceptStopBody,
  createProductBody,
  masterSearchQuery,
  otpBody,
  reasonBody,
  statusBody,
  storeJoinRequestBody,
  storePasswordBody,
  storeReturnsQuerySchema,
  subCategoryBody,
  updateProductBody,
  updateSubCategoryBody,
  updateVariantBody,
  workingHoursBody,
} from "../modules/store/store.schema.ts";

extendZodWithOpenApi(z);

type HttpMethod = "get" | "post" | "put" | "patch" | "delete";

export function buildOpenApiSpec() {
  const registry = new OpenAPIRegistry();

  registry.registerComponent("securitySchemes", "BearerAuth", {
    type: "http",
    scheme: "bearer",
    bearerFormat: "JWT",
  });

  const errorResponseSchemaRef = registry.register("ErrorResponse", apiErrorResponseSchema);

  const fallbackOkResponse = {
    200: {
      description: "Success",
      content: { "application/json": { schema: z.record(z.string(), z.any()) } },
    },
  };

  function toExampleKey(name: string, index: number): string {
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");
    return slug || `example_${index + 1}`;
  }

  function toOperationId(method: HttpMethod, routePath: string): string {
    const cleaned = routePath.replace(/^\/api\/v1\//, "").replace(/^\/+/, "");
    const parts = cleaned
      .split("/")
      .filter(Boolean)
      .flatMap((segment) => {
        if (segment.startsWith("{") && segment.endsWith("}")) {
          return ["By", segment.slice(1, -1)];
        }
        return segment.split("-");
      })
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1));
    return `${method}${parts.join("")}`;
  }

  function buildResponses(method: HttpMethod, path: string, secured: boolean) {
    const variants = ENDPOINT_RESPONSES[`${method.toUpperCase()} ${path}`];
    if (!variants || variants.length === 0) {
      return fallbackOkResponse;
    }

    const byStatus = new Map<number, ResponseVariantSpec[]>();
    for (const variant of variants) {
      const list = byStatus.get(variant.status) ?? [];
      list.push(variant);
      byStatus.set(variant.status, list);
    }

    const responses: Record<string, {
      description: string;
      content: {
        "application/json": {
          schema: z.ZodType;
          example?: Record<string, unknown>;
          examples?: Record<string, { summary: string; description?: string; value: Record<string, unknown> }>;
        };
      };
    }> = {};

    for (const [status, statusVariants] of byStatus.entries()) {
      const key = String(status);
      if (statusVariants.length === 1) {
        const single = statusVariants[0];
        responses[key] = {
          description: single.description ?? single.statusText,
          content: {
            "application/json": {
              schema: single.schema,
              example: resolveResponseExample(single),
            },
          },
        };
      } else {
        const uniqueSchemas: z.ZodType[] = [];
        for (const variant of statusVariants) {
          if (!uniqueSchemas.includes(variant.schema)) {
            uniqueSchemas.push(variant.schema);
          }
        }
        const combinedSchema =
          uniqueSchemas.length === 1
            ? uniqueSchemas[0]
            : z.union(uniqueSchemas as [z.ZodType, z.ZodType, ...z.ZodType[]]);

        const examples: Record<
          string,
          { summary: string; description?: string; value: Record<string, unknown> }
        > = {};
        statusVariants.forEach((variant, idx) => {
          examples[toExampleKey(variant.name, idx)] = {
            summary: variant.name,
            ...(variant.description ? { description: variant.description } : {}),
            value: resolveResponseExample(variant),
          };
        });

        responses[key] = {
          description: statusVariants[0].statusText,
          content: {
            "application/json": {
              schema: combinedSchema,
              examples,
            },
          },
        };
      }
    }

    const errorRef = {
      content: { "application/json": { schema: errorResponseSchemaRef } },
    };
    responses["400"] = { description: "Bad Request / Validation Error", ...errorRef };
    if (secured) {
      responses["401"] = { description: "Unauthorized", ...errorRef };
      responses["403"] = { description: "Forbidden", ...errorRef };
    }
    if (path.includes("{")) {
      responses["404"] = { description: "Not Found", ...errorRef };
    }
    responses["500"] = { description: "Internal Server Error", ...errorRef };

    return responses;
  }

  function buildPathParamsSchema(routePath: string): z.ZodObject | undefined {
    const matches = [...routePath.matchAll(/\{([^}]+)\}/g)];
    if (matches.length === 0) return undefined;
    const shape: Record<string, z.ZodType> = {};
    for (const match of matches) {
      const name = match[1];
      shape[name] =
        name === "barcode"
          ? z.string().min(1)
          : z.union([z.number().int().positive(), z.string().min(1)]);
    }
    return z.object(shape);
  }

  function addEndpoint(
    method: HttpMethod,
    path: string,
    tag: string,
    summary: string,
    secured = true,
    bodySchema?: z.ZodType,
    options?: {
      querySchema?: z.ZodObject;
      contentType?: "application/json" | "multipart/form-data";
      bodyRequired?: boolean;
    },
  ) {
    const request: {
      params?: z.ZodObject;
      query?: z.ZodObject;
      body?: { required?: boolean; content: Record<string, { schema: z.ZodType }> };
    } = {};

    const paramsSchema = buildPathParamsSchema(path);
    if (paramsSchema) {
      request.params = paramsSchema;
    }

    if (options?.querySchema) {
      request.query = options.querySchema;
    }

    if (bodySchema) {
      const contentType = options?.contentType ?? "application/json";
      request.body = {
        ...(options?.bodyRequired === false ? { required: false } : {}),
        content: { [contentType]: { schema: bodySchema } },
      };
    }

    registry.registerPath({
      method,
      path,
      operationId: toOperationId(method, path),
      tags: [tag],
      summary,
      ...(secured ? { security: [{ BearerAuth: [] }] } : {}),
      ...(Object.keys(request).length > 0 ? { request } : {}),
      responses: buildResponses(method, path, secured),
    });
  }

  // System
  addEndpoint("get", "/health", "System", "Health check", false);
  addEndpoint("get", "/api/v1/app-settings", "System", "Public brand names, support contacts, terms link, minimum order and header delivery time settings (supports optional lat/lng for nearest shipping company ETA)", false, undefined, { querySchema: optionalCoordsQuery });

  // Auth
  addEndpoint("post", "/api/v1/auth/customer/send-otp", "Auth", "Send customer 6-digit OTP to email (customer only — sign-up verification or OTP login)", false, sendOtpBody);
  addEndpoint("post", "/api/v1/auth/customer/verify-otp", "Auth", "Verify customer email OTP: logs in existing customer or returns registrationToken for new email", false, verifyOtpBody);
  addEndpoint("post", "/api/v1/auth/customer/register", "Auth", "Complete new customer registration (name, email, password) using registrationToken from verify-otp", false, customerRegisterBody);
  addEndpoint("post", "/api/v1/auth/customer/login", "Auth", "Customer login with email and password (customer only)", false, customerLoginBody);
  addEndpoint("post", "/api/v1/auth/customer/google", "Auth", "Sign in or register customer with Google ID token", false, googleLoginBody);
  addEndpoint("post", "/api/v1/auth/customer/apple", "Auth", "Sign in or register customer with Apple identity token (shown on Apple devices by frontend)", false, appleLoginBody);
  addEndpoint("post", "/api/v1/auth/staff/login", "Auth", "Staff login (store, driver, shipping manager, admin)", false, staffLoginBody);
  addEndpoint("post", "/api/v1/auth/refresh", "Auth", "Refresh access token", false, refreshBody);
  addEndpoint("post", "/api/v1/auth/logout", "Auth", "Log out from the current session only", true);
  addEndpoint("post", "/api/v1/auth/logout-all", "Auth", "Log out from all other devices using password (store & shipping company only)", true, logoutAllBody);
  addEndpoint("post", "/api/v1/auth/device-tokens", "Auth", "Register FCM device token", true, deviceTokenBody);
  addEndpoint("delete", "/api/v1/auth/device-tokens", "Auth", "Deactivate FCM device token", true, z.object({ token: z.string().min(1) }));

  // Notifications
  addEndpoint("get", "/api/v1/notifications", "Notifications", "List the caller's notifications, newest first, cursor paginated", true, undefined, { querySchema: notificationsQuery });
  addEndpoint("post", "/api/v1/notifications/{id}/read", "Notifications", "Mark one of the caller's notifications as read", true);
  addEndpoint("post", "/api/v1/notifications/read-all", "Notifications", "Mark every unread notification of the caller as read", true);

  // Customer
  addEndpoint("get", "/api/v1/customer/delivery-areas", "Customer", "Reference summary of delivery fees (Nabroh city vs. outside Nabroh city; display only — exact village & fee are resolved automatically from coordinates)", false);
  addEndpoint("get", "/api/v1/customer/addresses", "Customer", "List customer addresses with live coordinate-resolved delivery area info", true);
  addEndpoint("post", "/api/v1/customer/addresses", "Customer", "Create customer address (areaId is resolved automatically from lat/lng with nearest-area fallback; legacy areaId field is ignored; returns 400 LOCATION_OUT_OF_SUPPORT outside coverage)", true, addressBody);
  addEndpoint("patch", "/api/v1/customer/addresses/{id}", "Customer", "Update customer address (updating lat/lng recalculates areaId automatically; legacy areaId field is ignored; returns 400 LOCATION_OUT_OF_SUPPORT outside coverage)", true, addressPatchBody);
  addEndpoint("delete", "/api/v1/customer/addresses/{id}", "Customer", "Delete customer address", true);
  addEndpoint("get", "/api/v1/customer/banners", "Customer", "List active image-only home banners ordered by sortOrder", false);
  addEndpoint("get", "/api/v1/customer/categories", "Customer", "List active dynamic categories", false);
  addEndpoint("get", "/api/v1/customer/home", "Customer", "Unified public home feed: banners, categories, nearby stores (actual road distance), featured products, header delivery time & serviceCoverage when coords are supplied", false, undefined, { querySchema: homeQuery });
  addEndpoint("get", "/api/v1/customer/stores", "Customer", "Browse approved stores (supports optional lat/lng sorting by actual road distance)", false, undefined, { querySchema: listStoresQuery });
  addEndpoint("get", "/api/v1/customer/stores/{id}/products", "Customer", "List store products & variants (supports optional lat/lng for actual road distance)", false, undefined, { querySchema: storeProductsQuery });
  addEndpoint("get", "/api/v1/customer/products/featured", "Customer", "List admin-curated featured products with image, variantLabel & featuredLabel", false);
  addEndpoint("get", "/api/v1/customer/products/search", "Customer", "Search products by name across stores", false, undefined, { querySchema: globalSearchQuery });
  addEndpoint("get", "/api/v1/customer/products/{id}", "Customer", "One product: images, variants at their final prices, availability and its store", false);
  addEndpoint("get", "/api/v1/customer/stores/{id}", "Customer", "One store: phone, address, working hours, open state, optional road distance (lat/lng) and delivery estimate", false, undefined, { querySchema: optionalCoordsQuery });
  addEndpoint("get", "/api/v1/customer/issues", "Customer", "Every complaint this customer raised, newest first, with the admin's answer", true);
  addEndpoint("get", "/api/v1/customer/me", "Customer", "The customer's own profile, with his order count and outstanding debt", true);
  addEndpoint("patch", "/api/v1/customer/me", "Customer", "Update customer profile (name, phone, and optional avatar photo — accepts multipart/form-data or application/json)", true, customerProfilePatchBody, { contentType: "multipart/form-data" });
  addEndpoint("post", "/api/v1/customer/me/email/request", "Customer", "Send a verification code to a new email address", true, emailChangeRequestBody);
  addEndpoint("post", "/api/v1/customer/me/email/verify", "Customer", "Verify the code and move the account to the new email address", true, emailChangeVerifyBody);
  addEndpoint("patch", "/api/v1/customer/me/password", "Customer", "Change the customer's password (requires currentPassword when account has a password) or set one for OAuth accounts; keeps the single active session valid", true, customerPasswordBody);
  addEndpoint("delete", "/api/v1/customer/me", "Customer", "Close the account (requires password confirmation when account has a password): deactivated, sessions revoked, login refused", true, closeAccountBody);

  // Cart
  addEndpoint("get", "/api/v1/cart", "Cart", "Preview multi-stop cart (up to 4 stores) with delivery fees & debt", true, undefined, { querySchema: getCartQuery });
  addEndpoint("post", "/api/v1/cart/items", "Cart", "Add item to cart", true, addCartItemBody);
  addEndpoint("patch", "/api/v1/cart/items/{itemId}", "Cart", "Update cart item quantity", true, updateCartItemBody);
  addEndpoint("delete", "/api/v1/cart/items/{itemId}", "Cart", "Remove cart item", true);
  addEndpoint("delete", "/api/v1/cart", "Cart", "Clear cart", true);

  // Orders
  addEndpoint("post", "/api/v1/orders/checkout", "Orders", "Place COD multi-stop order and notify stores", true, checkoutBody);
  addEndpoint("get", "/api/v1/orders", "Orders", "List customer orders, newest first, paged by cursor, optionally filtered by active, completed, or cancelled", true, undefined, { querySchema: listOrdersQuery });
  addEndpoint("get", "/api/v1/orders/{id}", "Orders", "Get customer order details with stops and items", true);
  addEndpoint("get", "/api/v1/orders/{id}/tracking", "Orders", "Track an order: display status, timeline, live road distance & ETA range (stores range while preparing, driver-to-customer after assignment), and driver phone for direct call only (hidden once ended)", true);
  addEndpoint("post", "/api/v1/orders/{id}/cancel", "Orders", "Cancel whole order (allowed only while awaiting store confirmation, before any store accepts)", true, cancelOrderBody, { bodyRequired: false });
  addEndpoint("post", "/api/v1/orders/{id}/confirm-receipt", "Orders", "Customer confirms the delivered order reached him", true);
  addEndpoint("post", "/api/v1/orders/{id}/reorder", "Orders", "Put a past order's items back in the cart, reporting what was added and what was skipped and why", true);
  addEndpoint("post", "/api/v1/orders/{id}/rate", "Orders", "Rate store(s) and driver after delivery", true, rateOrderBody);
  addEndpoint("post", "/api/v1/orders/{id}/issues", "Orders", "Report missing/damaged/expired item with photo", true, createIssueBody, { contentType: "multipart/form-data" });
  addEndpoint("get", "/api/v1/orders/{id}/issues", "Orders", "The complaints on one order, with the admin's answer", true);

  // Store
  addEndpoint("post", "/api/v1/store/join-requests", "Store", "Submit a public store join request (email, addressText, ownerName, ownerPassword optional)", false, storeJoinRequestBody);
  addEndpoint("get", "/api/v1/store/me", "Store", "Get store profile, live open status & hasDefaultPassword", true);
  addEndpoint("patch", "/api/v1/store/me/password", "Store", "Change store owner password (does not revoke other sessions; use POST /api/v1/auth/logout-all explicitly)", true, storePasswordBody);
  addEndpoint("patch", "/api/v1/store/status", "Store", "Toggle manual open/closed override", true, statusBody);
  addEndpoint("put", "/api/v1/store/working-hours", "Store", "Configure weekly working hours (Africa/Cairo)", true, workingHoursBody);
  addEndpoint("get", "/api/v1/store/sub-categories", "Store", "List store sub-categories", true);
  addEndpoint("post", "/api/v1/store/sub-categories", "Store", "Create store sub-category", true, subCategoryBody);
  addEndpoint("patch", "/api/v1/store/sub-categories/{id}", "Store", "Update store sub-category (name, sortOrder, isActive)", true, updateSubCategoryBody);
  addEndpoint("delete", "/api/v1/store/sub-categories/{id}", "Store", "Delete store sub-category (unlinks products via set null)", true);
  addEndpoint("get", "/api/v1/store/catalog/barcode/{barcode}", "Store", "Lookup barcode across store -> master catalog -> Open Food Facts", true);
  addEndpoint("get", "/api/v1/store/catalog/master", "Store", "Search approved master catalog", true, undefined, { querySchema: masterSearchQuery });
  addEndpoint("get", "/api/v1/store/products", "Store", "List store products", true);
  addEndpoint("get", "/api/v1/store/products/archived", "Store", "List archived store products", true);
  addEndpoint("post", "/api/v1/store/products", "Store", "Create store product (master-linked or custom)", true, createProductBody);
  addEndpoint("post", "/api/v1/store/products/{id}/images", "Store", "Upload compressed WebP product images (max 5MB)", true, z.object({}), { contentType: "multipart/form-data" });
  addEndpoint("patch", "/api/v1/store/products/{id}", "Store", "Update store product", true, updateProductBody);
  addEndpoint("patch", "/api/v1/store/products/{id}/availability", "Store", "Toggle product isAvailable flag", true, z.object({ isAvailable: z.boolean() }));
  addEndpoint("patch", "/api/v1/store/variants/{id}", "Store", "Update product variant price/discount/availability", true, updateVariantBody);
  addEndpoint("post", "/api/v1/store/products/{id}/restore", "Store", "Restore an archived product (paused unless isAvailable is true)", true, z.object({ isAvailable: z.boolean().optional() }));
  addEndpoint("delete", "/api/v1/store/products/{id}", "Store", "Soft archive product", true);
  addEndpoint("get", "/api/v1/store/stops", "Store", "Store order board + driver status (own stop data only; excludes commissionPiasters, sequenceOrder & replacementAttempt)", true);
  addEndpoint("get", "/api/v1/store/stops/{stopId}", "Store", "One stop as the store opens it; stamps first view and returns store-safe parentOrder only (no customer totals, delivery fees, debt, stopsCount, commission or address PII)", true);
  addEndpoint("post", "/api/v1/store/stops/{stopId}/accept", "Store", "Answer a stop: accept in full or with unavailable items (>=50% auto-rejects); returns store-safe order summary only", true, acceptStopBody);
  addEndpoint("post", "/api/v1/store/stops/{stopId}/reject", "Store", "Reject stop; returns store-safe order summary only", true, reasonBody);
  addEndpoint("post", "/api/v1/store/stops/{stopId}/verify-pickup", "Store", "Verify 4-digit pickup OTP & lock customer cancel; returns store-safe order summary only (no allPickedUp)", true, otpBody);
  addEndpoint("post", "/api/v1/store/stops/{stopId}/verify-return", "Store", "Verify 4-digit return OTP & record store cash refund; returns stopId and store-safe updatedParent", true, otpBody);
  addEndpoint("get", "/api/v1/store/returns", "Store", "List store returning and returned stops", true, undefined, { querySchema: storeReturnsQuerySchema });
  addEndpoint("get", "/api/v1/store/stats", "Store", "Store revenue, orders & rating stats", true);

  // Driver
  addEndpoint("post", "/api/v1/driver/location", "Driver", "Update live driver GPS coordinates and broadcast real-time road distance & ETA range to active order rooms", true, driverLocationBody);
  addEndpoint("get", "/api/v1/driver/orders/active", "Driver", "The orders the company assigned to this driver, including customer address and phone immediately upon assignment", true);
  addEndpoint("post", "/api/v1/driver/stops/{stopId}/arrive", "Driver", "Confirm arrival (200m soft geofence) & reveal 4-digit pickup OTP", true, driverLocationBody);
  addEndpoint("post", "/api/v1/driver/stops/{stopId}/arrive-return", "Driver", "Confirm arrival at store for return (200m soft geofence) & reveal 4-digit return OTP", true, driverLocationBody);
  addEndpoint("post", "/api/v1/driver/orders/{parentOrderId}/deliver", "Driver", "Complete COD delivery & settle debt", true);
  addEndpoint("post", "/api/v1/driver/orders/{parentOrderId}/fail-delivery", "Driver", "Fail delivery, mark picked-up stops returning, add debt & 2nd-strike auto-ban (return OTP is revealed on arrive-return)", true, failDeliveryBody);
  addEndpoint("get", "/api/v1/driver/profile", "Driver", "Driver profile with photo, birthdate and derived age", true);
  addEndpoint("patch", "/api/v1/driver/profile", "Driver", "Update driver profile (name and/or birthdate; age is derived)", true, driverProfileBody);
  addEndpoint("post", "/api/v1/driver/profile/photo", "Driver", "Upload the driver profile photo", true, z.object({}), { contentType: "multipart/form-data" });
  addEndpoint("patch", "/api/v1/driver/password", "Driver", "Change the account password (does not revoke the active session)", true, driverPasswordBody);

  // Shipping company
  addEndpoint("get", "/api/v1/shipping-company/me", "Shipping company", "Company profile and driver counts", true);
  addEndpoint("patch", "/api/v1/shipping-company/me/address", "Shipping company", "Set or clear the company address", true, updateCompanyAddressBody);
  addEndpoint("patch", "/api/v1/shipping-company/me/password", "Shipping company", "Change the company's own password (does not revoke other sessions; use POST /api/v1/auth/logout-all explicitly)", true, companyPasswordBody);
  addEndpoint("get", "/api/v1/shipping-company/drivers", "Shipping company", "List the company's drivers", true, undefined, { querySchema: companyDriversQuerySchema });
  addEndpoint("post", "/api/v1/shipping-company/drivers", "Shipping company", "Add a driver to the company", true, createCompanyDriverBody);
  addEndpoint("get", "/api/v1/shipping-company/drivers/{id}", "Shipping company", "One driver: full data, delivered and returned counts", true);
  addEndpoint("patch", "/api/v1/shipping-company/drivers/{id}", "Shipping company", "Update a driver's phone, active state, availability or vehicle type", true, updateCompanyDriverBody);
  addEndpoint("get", "/api/v1/shipping-company/orders/available", "Shipping company", "Ready orders no company has claimed yet", true, undefined, { querySchema: availableOrdersQuerySchema });
  addEndpoint("get", "/api/v1/shipping-company/orders", "Shipping company", "The company's own orders", true, undefined, { querySchema: companyOrdersQuerySchema });
  addEndpoint("get", "/api/v1/shipping-company/orders/{id}", "Shipping company", "Order detail with stops, store contacts and timeline from ready_for_driver", true);
  addEndpoint("post", "/api/v1/shipping-company/orders/{id}/assign-driver", "Shipping company", "Assign one of the company's drivers to a ready order", true, assignDriverBody);
  addEndpoint("patch", "/api/v1/shipping-company/orders/{id}/reassign-driver", "Shipping company", "Swap the driver on the company's own order before any pickup", true, assignDriverBody);
  addEndpoint("post", "/api/v1/shipping-company/orders/{id}/confirm-collection", "Shipping company", "Record that the company received a delivered order's money", true);
  addEndpoint("get", "/api/v1/shipping-company/commission", "Shipping company", "Commission owed to the app, by week, with the claim waiting for review", true);
  addEndpoint("post", "/api/v1/shipping-company/commission/claims", "Shipping company", "Claim the whole outstanding commission as paid", true, submitCommissionClaimBody);
  addEndpoint("get", "/api/v1/shipping-company/commission/claims", "Shipping company", "The company's commission claims", true, undefined, { querySchema: commissionClaimListQuerySchema });
  addEndpoint("get", "/api/v1/shipping-company/stats", "Shipping company", "Sales, returns and commission owed to the app", true, undefined, { querySchema: companyStatsQuerySchema });
  addEndpoint("get", "/api/v1/geo/check", "Geo", "Public check whether coordinates fall inside a supported delivery region and preview the auto-resolved deliveryArea", false, undefined, { querySchema: coordinatesQuery });
  addEndpoint("get", "/api/v1/geo/reverse", "Geo", "Reverse geocode coordinates into city, address, service coverage status, and auto-resolved deliveryArea", false, undefined, { querySchema: reverseGeocodeQuery });

  // Admin & Shipping Manager
  addEndpoint("get", "/api/v1/admin/settings", "Admin", "Get platform settings & feature flags", true);
  addEndpoint("patch", "/api/v1/admin/settings", "Admin", "Update platform settings", true, settingsPatchBody);
  addEndpoint("get", "/api/v1/admin/categories", "Admin", "List all categories", true);
  addEndpoint("post", "/api/v1/admin/categories", "Admin", "Create new category", true, categoryBody);
  addEndpoint("patch", "/api/v1/admin/categories/{id}", "Admin", "Update category", true, categoryBody.partial());
  addEndpoint("get", "/api/v1/admin/banners", "Admin", "List all banners", true);
  addEndpoint("post", "/api/v1/admin/banners", "Admin", "Upload a new image-only banner (compressed WebP, max 5MB)", true);
  addEndpoint("patch", "/api/v1/admin/banners/{id}", "Admin", "Update banner sortOrder or active flag", true, bannerPatchBody);
  addEndpoint("post", "/api/v1/admin/banners/{id}/image", "Admin", "Replace banner image and delete the old file", true);
  addEndpoint("delete", "/api/v1/admin/banners/{id}", "Admin", "Delete banner and its stored image file", true);
  addEndpoint("get", "/api/v1/admin/delivery-zones", "Admin", "List delivery zones & village areas", true);
  addEndpoint("post", "/api/v1/admin/delivery-zones", "Admin", "Create delivery zone group", true, zoneBody);
  addEndpoint("patch", "/api/v1/admin/delivery-zones/{id}", "Admin", "Update delivery zone group fee", true, zoneBody.partial());
  addEndpoint("post", "/api/v1/admin/delivery-areas", "Admin", "Create village/city area with coordinates, radiusMeters and optional boundaryCode", true, areaBody);
  addEndpoint("patch", "/api/v1/admin/delivery-areas/{id}", "Admin", "Update village/city area (coordinates, radiusMeters, boundaryCode, zone or active flag)", true, areaBody.partial());
  addEndpoint("get", "/api/v1/admin/master-products", "Admin", "List master catalog products & drafts", true);
  addEndpoint("get", "/api/v1/admin/master-products/drafts", "Admin", "List pending master product drafts waiting for review, oldest first", true);
  addEndpoint("post", "/api/v1/admin/master-products", "Admin", "Create approved master product", true, masterProductBody);
  addEndpoint("post", "/api/v1/admin/master-products/{id}/approve", "Admin", "Approve Open Food Facts draft", true, approveMasterBody);
  addEndpoint("patch", "/api/v1/admin/master-products/{id}", "Admin", "Edit a master product (records review changes for pending drafts)", true, patchMasterBody);
  addEndpoint("post", "/api/v1/admin/master-products/{id}/reject", "Admin", "Reject a master product draft with reason", true, rejectMasterBody);
  addEndpoint("delete", "/api/v1/admin/master-products/{id}", "Admin", "Delete an unused master product (refused while active store products link to it)", true);
  addEndpoint("post", "/api/v1/admin/master-products/{id}/merge", "Admin", "Merge a duplicate master product into an approved target entry", true, mergeMasterBody);
  addEndpoint("post", "/api/v1/admin/master-products/import", "Admin", "Bulk import master catalog items", true, importMasterBody);
  addEndpoint("post", "/api/v1/admin/products/{id}/promote-to-master", "Admin", "Promote custom store product to master catalog", true, promoteMasterBody);
  addEndpoint("get", "/api/v1/admin/products/featured", "Admin", "List currently featured products", true);
  addEndpoint("patch", "/api/v1/admin/products/{id}/featured", "Admin", "Toggle featured status, sortOrder or featuredLabel on a product", true, productFeaturedBody);
  addEndpoint("post", "/api/v1/admin/stores", "Admin", "Create store & owner user (email, addressText, ownerName, ownerPassword optional)", true, createStoreBody);
  addEndpoint("get", "/api/v1/admin/store-join-requests", "Admin", "List store join requests (optional status filter)", true);
  addEndpoint("post", "/api/v1/admin/store-join-requests/{id}/approve", "Admin", "Approve store join request, create store/owner & send best-effort email if present", true, approveStoreJoinRequestBody);
  addEndpoint("post", "/api/v1/admin/store-join-requests/{id}/reject", "Admin", "Reject store join request with reason & send best-effort email if present", true, rejectStoreJoinRequestBody);
  addEndpoint("post", "/api/v1/admin/stores/{id}/reset-password", "Admin", "Reset store owner password to default (phone number) without revoking active sessions", true);
  addEndpoint("post", "/api/v1/admin/shipping-companies/{id}/reset-password", "Admin", "Reset shipping company password to default (phone number) without revoking active sessions", true);
  addEndpoint("post", "/api/v1/admin/drivers/{id}/reset-password", "Admin", "Reset driver password to default (phone number) without revoking active sessions", true);
  addEndpoint("patch", "/api/v1/admin/stores/{id}", "Admin", "Approve store, update email or set commission override", true, updateStoreAdminBody);
  addEndpoint("post", "/api/v1/admin/stores/{id}/cover", "Admin", "Upload or replace store cover background image (compressed WebP, max 5MB)", true);
  addEndpoint("delete", "/api/v1/admin/stores/{id}/cover", "Admin", "Remove store cover background image and delete the stored file", true);
  addEndpoint("patch", "/api/v1/admin/products/{id}/commission", "Admin", "Set product commission override", true, productCommissionBody);
  addEndpoint("post", "/api/v1/admin/orders/{id}/reassign-driver", "Admin", "Reassign driver & revoke old pickup OTPs", true, reassignDriverBody);
  addEndpoint("get", "/api/v1/admin/stops/overdue", "Admin", "List awaiting store stops whose SLA deadline has expired, oldest first", true, undefined, { querySchema: adminOverdueStopsQuerySchema });
  addEndpoint("post", "/api/v1/admin/stops/{stopId}/reassign-store", "Admin", "Reassign an overdue awaiting store stop (only after SLA deadline expires) to the next matching store (or drop it if none matches); the customer is notified of a store change only once the replacement store accepts, or immediately if dropped/cancelled", true, reassignStopStoreBody);
  addEndpoint("post", "/api/v1/admin/stops/{stopId}/emergency-cancel", "Admin", "Emergency cancel an accepted stop before pickup; recalculates order totals and notifies all parties", true, emergencyCancelStopBody);
  addEndpoint("get", "/api/v1/admin/commission/claims", "Admin", "Shipping company commission claims awaiting review", true);
  addEndpoint("get", "/api/v1/admin/commission/claims/{id}", "Admin", "One claim with the ledger rows it covers", true);
  addEndpoint("patch", "/api/v1/admin/commission/claims/{id}/accept", "Admin", "Accept a claim: the money arrived, the rows settle", true);
  addEndpoint("patch", "/api/v1/admin/commission/claims/{id}/reject", "Admin", "Reject a claim with a reason; the amount stays outstanding", true, rejectClaimBody);
  addEndpoint("get", "/api/v1/admin/stores/reliability", "Admin", "Per store over a window: stops received, refused or timed out, and the ratio, worst first", true);
  addEndpoint("get", "/api/v1/admin/commission/overview", "Admin", "Per company: outstanding commission, its age, pending claims, accepted total", true);
  addEndpoint("get", "/api/v1/admin/issues", "Admin", "List customer order issues", true);
  addEndpoint("get", "/api/v1/admin/returns", "Admin", "List returning and returned stops with filters", true);
  addEndpoint("post", "/api/v1/admin/shipping-companies", "Admin", "Create a shipping company account", true);
  addEndpoint("get", "/api/v1/admin/shipping-companies", "Admin", "List shipping companies with driver counts", true);
  addEndpoint("get", "/api/v1/admin/orders", "Admin", "Every order with status, company, driver, area and amounts", true);
  addEndpoint("patch", "/api/v1/admin/issues/{id}", "Admin", "Update/resolve customer order issue", true, updateIssueBody);
  addEndpoint("patch", "/api/v1/admin/customers/{id}/ban", "Admin", "Ban/unban customer & revoke sessions", true, banCustomerBody);
  addEndpoint("patch", "/api/v1/admin/customers/{id}/cod-block", "Admin", "Toggle customer COD block", true, codBlockBody);

  const generator = new OpenApiGeneratorV3(registry.definitions);
  return generator.generateDocument({
    openapi: "3.0.3",
    info: {
      title: `${BRAND_NAME} API`,
      version: "1.0.0",
      description: "Multi-stop grocery & local delivery platform API for Nabroh & surrounding villages.",
    },
  });
}

export type OpenApiSpec = ReturnType<typeof buildOpenApiSpec>;

const AUDIENCE_TITLES: Record<ApiAudience, string> = {
  customer: `${BRAND_NAME} — Customer Mobile API`,
  store: `${BRAND_NAME} — Store API`,
  "shipping-company": `${BRAND_NAME} — Shipping Company API`,
  driver: `${BRAND_NAME} — Driver API`,
  admin: `${BRAND_NAME} — Admin API`,
};

const OPENAPI_METHODS = ["get", "post", "put", "patch", "delete"] as const;

export function buildAudienceOpenApiSpec(
  audience: ApiAudience,
  baseSpec?: OpenApiSpec,
): OpenApiSpec {
  const spec = baseSpec ?? buildOpenApiSpec();
  const filteredPaths: NonNullable<OpenApiSpec["paths"]> = {};

  for (const [routePath, pathItem] of Object.entries(spec.paths ?? {})) {
    if (!pathItem) continue;
    const matchedMethods: Record<string, unknown> = {};
    for (const method of OPENAPI_METHODS) {
      const operation = (pathItem as Record<string, { tags?: string[] } | undefined>)[method];
      if (!operation) continue;
      const tag = operation.tags?.[0] ?? "";
      if (resolveAudienceFolder(audience, routePath, tag)) {
        matchedMethods[method] = operation;
      }
    }
    if (Object.keys(matchedMethods).length > 0) {
      filteredPaths[routePath] = matchedMethods as NonNullable<OpenApiSpec["paths"]>[string];
    }
  }

  return {
    ...spec,
    info: {
      ...spec.info,
      title: AUDIENCE_TITLES[audience],
    },
    paths: filteredPaths,
  };
}
