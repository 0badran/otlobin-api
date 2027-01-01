import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

extendZodWithOpenApi(z);
import {
  ADMIN_ALERT_EMAIL_EVENTS,
  COMMISSION_CLAIM_STATUSES,
  CUSTOMER_DISPLAY_STATUSES,
  CUSTOMER_TIMELINE_STATUSES,
  DELIVERY_FAILURE_REASONS,
  DISCOUNT_TYPES,
  LEDGER_ENTRY_TYPES,
  MANUAL_STORE_OVERRIDES,
  MASTER_PRODUCT_SOURCES,
  MASTER_PRODUCT_STATUSES,
  ORDER_ISSUE_STATUSES,
  ORDER_ISSUE_TYPES,
  PARENT_ORDER_STATUSES,
  STOP_CANCEL_REASONS,
  STOP_STATUSES,
  STORE_JOIN_REQUEST_STATUSES,
  SUBSTITUTION_DECISION_STATUSES,
  SUBSTITUTION_PREFERENCES,
  UNIT_TYPES,
  USER_ROLES,
  VEHICLE_TYPES,
} from "../../config/constants.ts";

function enumValues<const T extends Record<string, string>>(obj: T): [T[keyof T], ...Array<T[keyof T]>] {
  return Object.values(obj) as [T[keyof T], ...Array<T[keyof T]>];
}

export const isoDateTimeSchema = z.iso.datetime();
export const nullableIsoDateTimeSchema = isoDateTimeSchema.nullable();
export const isoDateSchema = z.iso.date();
export const nullableIsoDateSchema = isoDateSchema.nullable();

export const userRoleSchema = z.enum(enumValues(USER_ROLES));
export const vehicleTypeSchema = z.enum(enumValues(VEHICLE_TYPES));
export const unitTypeSchema = z.enum(enumValues(UNIT_TYPES));
export const discountTypeSchema = z.enum(enumValues(DISCOUNT_TYPES));
export const manualStoreOverrideSchema = z.enum(enumValues(MANUAL_STORE_OVERRIDES));
export const masterProductSourceSchema = z.enum(enumValues(MASTER_PRODUCT_SOURCES));
export const masterProductStatusSchema = z.enum(enumValues(MASTER_PRODUCT_STATUSES));
export const storeJoinRequestStatusSchema = z.enum(enumValues(STORE_JOIN_REQUEST_STATUSES));
export const parentOrderStatusSchema = z.enum(enumValues(PARENT_ORDER_STATUSES));
export const customerDisplayStatusSchema = z.enum(enumValues(CUSTOMER_DISPLAY_STATUSES));
export const customerTimelineStatusSchema = z.enum(enumValues(CUSTOMER_TIMELINE_STATUSES));
export const stopStatusSchema = z.enum(enumValues(STOP_STATUSES));
export const substitutionPreferenceSchema = z.enum(enumValues(SUBSTITUTION_PREFERENCES));
export const substitutionDecisionStatusSchema = z.enum(enumValues(SUBSTITUTION_DECISION_STATUSES));
export const stopCancelReasonSchema = z.enum(enumValues(STOP_CANCEL_REASONS));
export const deliveryFailureReasonSchema = z.enum(enumValues(DELIVERY_FAILURE_REASONS));
export const ledgerEntryTypeSchema = z.enum(enumValues(LEDGER_ENTRY_TYPES));
export const commissionClaimStatusSchema = z.enum(enumValues(COMMISSION_CLAIM_STATUSES));
export const orderIssueTypeSchema = z.enum(enumValues(ORDER_ISSUE_TYPES));
export const orderIssueStatusSchema = z.enum(enumValues(ORDER_ISSUE_STATUSES));
export const adminAlertEmailEventSchema = z.enum(enumValues(ADMIN_ALERT_EMAIL_EVENTS));

export const apiErrorResponseSchema = z
  .object({
    error: z
      .object({
        code: z.string(),
        message: z.string(),
        details: z.unknown().optional(),
      })
      .strict(),
  })
  .strict();

export const messageResponseSchema = z
  .object({
    message: z.string(),
  })
  .strict();

export const geoRegionSchema = z
  .object({
    code: z.string(),
    name: z.string(),
  })
  .strict();

export const geoDeliveryAreaPreviewSchema = z
  .object({
    id: z.number().int(),
    name: z.string(),
    displayName: z.string(),
    zoneId: z.number().int(),
    zoneName: z.string(),
    matchType: z.enum(["direct", "nearest"]),
    distanceMeters: z.number(),
    baseDeliveryFeePiasters: z.number().int().optional(),
    extraStoreFeePiasters: z.number().int().optional(),
  })
  .strict();

export const headerDeliveryTimeSchema = z
  .object({
    baseDeliveryMinutes: z.number().int(),
    extraStopDeliveryMinutes: z.number().int(),
    bufferMinutes: z.number().int(),
    minMinutes: z.number().int(),
    maxMinutes: z.number().int(),
    source: z.enum(["nearest_shipping_company", "default_settings"]),
    nearestCompanyDistanceMeters: z.number().nullable(),
  })
  .strict();

export const addressSnapshotSchema = z
  .object({
    areaId: z.number().int(),
    areaName: z.string(),
    zoneId: z.number().int(),
    zoneName: z.string(),
    areaMatchType: z.enum(["direct", "nearest"]).optional(),
    areaDistanceMeters: z.number().optional(),
    label: z.string(),
    street: z.string(),
    building: z.string().nullable().optional(),
    floor: z.string().nullable().optional(),
    apartment: z.string().nullable().optional(),
    landmark: z.string().nullable().optional(),
    phone: z.string(),
    secondaryPhone: z.string().nullable().optional(),
    lat: z.number(),
    lng: z.number(),
  })
  .strict();

export const checkoutIdempotencyPayloadSchema = z
  .object({
    addressId: z.number().int(),
    substitutionPreference: z.string(),
    items: z.array(
      z
        .object({
          variantId: z.number().int(),
          quantity: z.number().int(),
          notes: z.string().nullable(),
        })
        .strict(),
    ),
  })
  .strict();

export const commissionClaimSchema = z
  .object({
    id: z.number().int(),
    shippingCompanyId: z.number().int(),
    periodStart: isoDateTimeSchema,
    periodEnd: isoDateTimeSchema,
    amountPiasters: z.number().int(),
    entryCount: z.number().int(),
    status: commissionClaimStatusSchema,
    referenceNote: z.string().nullable(),
    submittedAt: isoDateTimeSchema,
    reviewedAt: nullableIsoDateTimeSchema,
    rejectionReason: z.string().nullable(),
  })
  .strict();
