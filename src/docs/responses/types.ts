import type { z } from "zod";

/**
 * Single source of truth entry for one documented HTTP response variant of an endpoint.
 * Feeds both OpenAPI 3.0.3 (Swagger UI at `/docs`) and dynamic Postman collections
 * (`/docs/postman/{audience}`).
 */
export interface ResponseVariantSpec {
  /** Display name in Postman saved examples and OpenAPI example summary. */
  name: string;
  /** Exact HTTP status code returned by the route handler (200, 201, ...). */
  status: number;
  /** HTTP status reason phrase used by Postman (e.g. "OK", "Created"). */
  statusText: string;
  /** Strict Zod schema representing the exact JSON response shape. */
  schema: z.ZodType;
  /** Optional sanitized JSON example override; auto-generated from `schema` when omitted. */
  body?: Record<string, unknown>;
  /** Optional description explaining when this variant is returned. */
  description?: string;
}

export type EndpointResponsesMap = Record<string, readonly ResponseVariantSpec[]>;
