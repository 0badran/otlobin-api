import { z } from "zod";
import { DELIVERY_FAILURE_REASONS } from "../../config/constants.ts";
import { MESSAGES } from "../../locales/ar.ts";
import {
  birthDateSchema,
  latSchema,
  lngSchema,
  passwordSchema,
  positiveIntIdSchema,
} from "../../utils/validation.ts";

export const parentOrderIdParam = z.object({
  parentOrderId: positiveIntIdSchema,
});

export const driverStopIdParam = z.object({
  stopId: positiveIntIdSchema,
});

export const driverLocationBody = z.object({
  lat: latSchema,
  lng: lngSchema,
});

/** Profile fields a driver maintains themselves (age is derived from birthDate, never accepted). */
export const driverProfileBody = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    birthDate: birthDateSchema.nullable().optional(),
  })
  .strict()
  .refine((data) => data.name !== undefined || data.birthDate !== undefined, {
    message: MESSAGES.common.nothingToUpdate,
  });

export const driverPasswordBody = z.object({
  currentPassword: z.string().min(1).max(100),
  newPassword: passwordSchema,
});

export const failDeliveryBody = z.object({
  reason: z.enum([
    DELIVERY_FAILURE_REASONS.CUSTOMER_REFUSED,
    DELIVERY_FAILURE_REASONS.CUSTOMER_NO_ANSWER,
    DELIVERY_FAILURE_REASONS.DRIVER_ISSUE,
    DELIVERY_FAILURE_REASONS.STORE_ISSUE,
    DELIVERY_FAILURE_REASONS.OTHER,
  ]),
  deliveryFeePaidByCustomer: z.boolean(),
  note: z.string().trim().max(500).optional(),
});
