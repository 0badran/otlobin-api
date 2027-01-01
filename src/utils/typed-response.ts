import type { Response } from "express";
import type { z } from "zod";

/**
 * Sends a JSON response whose payload is checked at compile time against the route's Zod
 * response schema, keeping Express handlers and OpenAPI/Postman docs in sync with zero runtime overhead.
 */
export function sendTypedJson<S extends z.ZodType>(
  res: Response,
  _schema: S,
  payload: z.input<S>,
  status = 200,
): void {
  res.status(status).json(payload);
}
