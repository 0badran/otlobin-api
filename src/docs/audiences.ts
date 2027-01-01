export const ALL_AUDIENCES = [
  "customer",
  "store",
  "shipping-company",
  "driver",
  "admin",
] as const;

export type ApiAudience = (typeof ALL_AUDIENCES)[number];
export type PostmanAudience = ApiAudience;

export const SHARED_AUTH_PATHS = new Set([
  "/api/v1/auth/refresh",
  "/api/v1/auth/logout",
  "/api/v1/auth/device-tokens",
]);

export const CUSTOMER_FOLDER_ORDER = [
  "00 - System & Geo",
  "01 - Auth (Customer)",
  "02 - Home & Catalog",
  "03 - Profile & Addresses",
  "04 - Cart",
  "05 - Orders, Tracking & Feedback",
  "06 - Notifications",
] as const;

export const STORE_FOLDER_ORDER = [
  "00 - System",
  "01 - Auth (Store)",
  "02 - Store Profile & Settings",
  "03 - Catalog & Products",
  "04 - Order Stops & Fulfillment",
  "05 - Returns, Stats & Notifications",
] as const;

export const SHIPPING_COMPANY_FOLDER_ORDER = [
  "00 - System & Geo",
  "01 - Auth (Shipping Company)",
  "02 - Company Profile",
  "03 - Drivers Management",
  "04 - Orders & Dispatch",
  "05 - Commission & Stats",
  "06 - Notifications",
] as const;

export const DRIVER_FOLDER_ORDER = [
  "00 - System",
  "01 - Auth (Driver)",
  "02 - Driver Profile",
  "03 - Active Orders & Delivery",
  "04 - Notifications",
] as const;

export const ADMIN_FOLDER_ORDER = [
  "00 - System & Geo",
  "01 - Auth (Admin)",
  "02 - Platform Config & Banners",
  "03 - Master Catalog & Featured",
  "04 - Stores, Join Requests & Accounts",
  "05 - Orders, Dispatch, Issues & Returns",
  "06 - Shipping Companies & Commission",
  "07 - Notifications",
] as const;

export function getFolderOrder(audience: ApiAudience): readonly string[] {
  if (audience === "customer") return CUSTOMER_FOLDER_ORDER;
  if (audience === "store") return STORE_FOLDER_ORDER;
  if (audience === "shipping-company") return SHIPPING_COMPANY_FOLDER_ORDER;
  if (audience === "driver") return DRIVER_FOLDER_ORDER;
  return ADMIN_FOLDER_ORDER;
}

function resolveCustomerFolder(path: string, tag: string): string | null {
  if (path === "/health" || path === "/api/v1/app-settings" || tag === "Geo") {
    return "00 - System & Geo";
  }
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
  if (path === "/health" || path === "/api/v1/app-settings") return "00 - System";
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
  if (path === "/health" || path === "/api/v1/app-settings" || tag === "Geo") {
    return "00 - System & Geo";
  }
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
  if (path === "/health" || path === "/api/v1/app-settings") return "00 - System";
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
  if (path === "/health" || path === "/api/v1/app-settings" || tag === "Geo") {
    return "00 - System & Geo";
  }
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

export function resolveAudienceFolder(
  audience: ApiAudience,
  path: string,
  tag: string,
): string | null {
  if (audience === "customer") return resolveCustomerFolder(path, tag);
  if (audience === "store") return resolveStoreFolder(path, tag);
  if (audience === "shipping-company") return resolveShippingCompanyFolder(path, tag);
  if (audience === "driver") return resolveDriverFolder(path, tag);
  return resolveAdminFolder(path, tag);
}
