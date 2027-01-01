import { z } from "zod";
import { CAIRO_TIMEZONE, UNIT_TYPES } from "../config/constants.ts";
import { MESSAGES } from "../locales/ar.ts";
import { normalizeDigits } from "./digits.ts";

export { normalizeDigits };

const ISO_DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_NAIVE_DATETIME_RE = /^\d{4}-\d{2}-\d{2}[Tt]\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?$/;
const ISO_OFFSET_DATETIME_RE =
  /^\d{4}-\d{2}-\d{2}[Tt]\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:[Zz]|[+-]\d{2}:?\d{2})$/;

/**
 * Normalizes numeric string inputs (including Arabic/English digits) before Zod numeric coercion.
 * Empty/whitespace strings become NaN so they fail validation rather than coercing silently to 0.
 */
export function normalizeNumericInput(val: unknown): unknown {
  if (typeof val !== "string") {
    return val;
  }
  const normalized = normalizeDigits(val.trim());
  return normalized === "" ? Number.NaN : normalized;
}

export function numericInput<T extends z.ZodType<number>>(schema: T) {
  return z.preprocess(normalizeNumericInput, schema);
}

/**
 * Parses an ISO 8601 date or datetime string into a UTC Date, interpreting date-only
 * (`YYYY-MM-DD`) and offset-less datetimes in Africa/Cairo using Temporal (`disambiguation: "compatible"`,
 * which shifts spring-forward gaps like 2026-04-24 00:00 -> 01:00+03:00 and picks the earlier +03:00
 * offset on October fall-back repeats).
 */
export function parseCairoIsoDate(input: string): Date {
  const s = normalizeDigits(input.trim());
  if (ISO_DATE_ONLY_RE.test(s)) {
    const zdt = Temporal.PlainDate.from(s).toZonedDateTime(CAIRO_TIMEZONE);
    return new Date(zdt.epochMilliseconds);
  }
  if (ISO_NAIVE_DATETIME_RE.test(s)) {
    const zdt = Temporal.PlainDateTime.from(s).toZonedDateTime(CAIRO_TIMEZONE, {
      disambiguation: "compatible",
    });
    return new Date(zdt.epochMilliseconds);
  }
  if (ISO_OFFSET_DATETIME_RE.test(s)) {
    const instant = Temporal.Instant.from(s);
    return new Date(instant.epochMilliseconds);
  }
  throw new Error("Invalid ISO 8601 date or datetime");
}

/**
 * Whole years between a date-only birthdate and today on the Cairo calendar.
 * Date-only arithmetic, so no timezone or DST drift.
 */
export function ageFromBirthDate(birthDate: string): number {
  const birth = Temporal.PlainDate.from(normalizeDigits(birthDate.trim()));
  const today = Temporal.Now.plainDateISO(CAIRO_TIMEZONE);
  return today.since(birth, { largestUnit: "years" }).years;
}

export const MIN_DRIVER_AGE_YEARS = 16;
export const MAX_DRIVER_AGE_YEARS = 80;

/** A real calendar date, not in the future, implying an age a driver can plausibly have. */
export const birthDateSchema = z
  .string()
  .trim()
  .transform(normalizeDigits)
  .pipe(
    z.string().refine((val) => {
      if (!ISO_DATE_ONLY_RE.test(val)) {
        return false;
      }
      let birth: Temporal.PlainDate;
      try {
        birth = Temporal.PlainDate.from(val);
      } catch {
        return false;
      }
      const age = ageFromBirthDate(val);
      if (birth.toString() !== val) {
        return false;
      }
      return age >= MIN_DRIVER_AGE_YEARS && age <= MAX_DRIVER_AGE_YEARS;
    }, MESSAGES.validation.invalidBirthDate(MIN_DRIVER_AGE_YEARS, MAX_DRIVER_AGE_YEARS)),
  );

export const cairoDateSchema = z.string().transform((val, ctx) => {
  try {
    return parseCairoIsoDate(val);
  } catch {
    ctx.addIssue({
      code: "custom",
      message: MESSAGES.validation.invalidDateTimeFormat,
    });
    return z.NEVER;
  }
});

export const egyptPhoneSchema = z
  .string()
  .trim()
  .transform(normalizeDigits)
  .pipe(z.string().regex(/^01[0125]\d{8}$/, MESSAGES.validation.invalidEgyptPhone));

export function otpCodeSchema(length: number, message: string) {
  return z
    .string()
    .trim()
    .transform(normalizeDigits)
    .pipe(z.string().regex(new RegExp(`^\\d{${length}}$`), message));
}

export const barcodeSchema = z
  .string()
  .trim()
  .transform(normalizeDigits)
  .pipe(z.string().max(64));

export const timeSlotSchema = z
  .string()
  .trim()
  .transform(normalizeDigits)
  .pipe(z.string().regex(/^\d{2}:\d{2}$/, MESSAGES.validation.invalidTimeFormat));

export const normalizedDigitsString = (maxLength: number) =>
  z.string().trim().transform(normalizeDigits).pipe(z.string().max(maxLength));

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email(MESSAGES.validation.invalidEmail))
  .refine((val) => val.length <= 160, MESSAGES.validation.emailMaxLength);

export const passwordSchema = z.string().min(6).max(100);

export const positiveIntIdSchema = numericInput(z.coerce.number().int().positive());

export function idParamSchema() {
  return z.object({ id: positiveIntIdSchema });
}

export const unitTypeSchema = z.enum([
  UNIT_TYPES.PIECE,
  UNIT_TYPES.KG,
  UNIT_TYPES.GRAM,
  UNIT_TYPES.PACK,
  UNIT_TYPES.AMOUNT_PACK,
]);

export const latSchema = numericInput(z.coerce.number().min(-90).max(90));
export const lngSchema = numericInput(z.coerce.number().min(-180).max(180));

export const optionalCoordsQuery = z
  .object({
    lat: latSchema.optional(),
    lng: lngSchema.optional(),
  })
  .refine((d) => (d.lat === undefined) === (d.lng === undefined), {
    message: MESSAGES.validation.coordsPaired,
    path: ["lng"],
  });

export const itemQuantitySchema = numericInput(z.coerce.number().int().min(1).max(100));
export const itemNotesSchema = z.string().trim().max(300).optional();
