import { adminResponses } from "./admin.responses.ts";
import { authResponses } from "./auth.responses.ts";
import { cartResponses } from "./cart.responses.ts";
import { customerResponses } from "./customer.responses.ts";
import { driverResponses } from "./driver.responses.ts";
import { notificationsResponses } from "./notifications.responses.ts";
import { ordersResponses } from "./orders.responses.ts";
import { shippingCompanyResponses } from "./shipping-company.responses.ts";
import { storeResponses } from "./store.responses.ts";
import { systemGeoResponses } from "./system-geo.responses.ts";
import type { EndpointResponsesMap } from "./types.ts";

/**
 * Aggregated Single Source of Truth mapping `"METHOD /openapi/path"` to strict Zod response
 * schemas and sanitized JSON examples.
 */
export const ENDPOINT_RESPONSES: EndpointResponsesMap = {
  ...systemGeoResponses,
  ...authResponses,
  ...notificationsResponses,
  ...customerResponses,
  ...cartResponses,
  ...ordersResponses,
  ...shippingCompanyResponses,
  ...storeResponses,
  ...driverResponses,
  ...adminResponses,
};
