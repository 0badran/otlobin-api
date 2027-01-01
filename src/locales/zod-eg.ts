import type { z } from "zod";

const TYPE_LABELS: Record<string, string> = {
  string: "نص",
  number: "رقم",
  int: "رقم صحيح",
  boolean: "قيمة صح أو غلط",
  bigint: "رقم كبير",
  symbol: "رمز",
  undefined: "قيمة فاضية",
  null: "قيمة فاضية",
  array: "قائمة",
  object: "بيانات",
  date: "تاريخ",
  map: "خريطة",
  set: "مجموعة",
  file: "ملف",
  promise: "طلب",
  NaN: "قيمة مش رقم",
};

const FORMAT_LABELS: Record<string, string> = {
  regex: "الصيغة",
  email: "الإيميل",
  url: "الرابط",
  emoji: "إيموجي",
  uuid: "المعرّف",
  guid: "المعرّف",
  nanoid: "المعرّف",
  cuid: "المعرّف",
  cuid2: "المعرّف",
  ulid: "المعرّف",
  ipv4: "عنوان الـ IP",
  ipv6: "عنوان الـ IP",
  cidrv4: "نطاق الـ IP",
  cidrv6: "نطاق الـ IP",
  base64: "صيغة base64",
  base64url: "صيغة base64url",
  json_string: "صيغة JSON",
  e164: "رقم الموبايل",
  jwt: "رمز الدخول",
  date: "التاريخ",
  time: "الوقت",
  datetime: "التاريخ والوقت",
  duration: "المدة",
};

const SIZING_UNITS: Record<string, { unit: string }> = {
  string: { unit: "حرف" },
  file: { unit: "بايت" },
  array: { unit: "عنصر" },
  set: { unit: "عنصر" },
  map: { unit: "عنصر" },
};

function formatValues(values: readonly unknown[]): string {
  return values.map((v) => (typeof v === "string" ? v : String(v))).join(" أو ");
}

/**
 * خريطة أخطاء Zod v4 باللهجة المصرية عشان رسائل الحقول (`error.details.fieldErrors`)
 * ترجع مباشرة جاهزة للعرض في التطبيقات.
 */
export const zodEgyptianErrorMap: z.core.$ZodErrorMap = (issue) => {
  switch (issue.code) {
    case "invalid_type": {
      if (issue.input === undefined || issue.input === null) {
        return "الحقل ده مطلوب";
      }
      const expected = TYPE_LABELS[issue.expected] ?? issue.expected;
      return `لازم تدخل ${expected} صح`;
    }
    case "invalid_value": {
      if (issue.values.length === 1) {
        return `القيمة لازم تكون ${String(issue.values[0])}`;
      }
      return `اختيار مش مظبوط، اختار واحد من: ${formatValues(issue.values)}`;
    }
    case "too_big": {
      const sizing = issue.origin ? SIZING_UNITS[issue.origin] : undefined;
      const limit = issue.maximum.toString();
      if (issue.origin === "string") {
        return issue.inclusive
          ? `مينفعش يزيد عن ${limit} حرف`
          : `لازم يكون أقل من ${limit} حرف`;
      }
      if (issue.origin === "array" || issue.origin === "set" || issue.origin === "map") {
        return issue.inclusive
          ? `مينفعش تختار أكتر من ${limit} ${sizing?.unit ?? "عنصر"}`
          : `لازم يكون أقل من ${limit} ${sizing?.unit ?? "عنصر"}`;
      }
      if (issue.origin === "file") {
        return `حجم الملف كبير، الحد الأقصى ${limit} بايت`;
      }
      return issue.inclusive
        ? `لازم تكون القيمة ${limit} أو أقل`
        : `لازم تكون القيمة أقل من ${limit}`;
    }
    case "too_small": {
      const sizing = issue.origin ? SIZING_UNITS[issue.origin] : undefined;
      const limit = issue.minimum.toString();
      if (issue.origin === "string") {
        if (limit === "1" && issue.inclusive) {
          return "الحقل ده مينفعش يكون فاضي";
        }
        return issue.inclusive
          ? `لازم يكون ${limit} حروف على الأقل`
          : `لازم يكون أكتر من ${limit} حروف`;
      }
      if (issue.origin === "array" || issue.origin === "set" || issue.origin === "map") {
        if (limit === "1" && issue.inclusive) {
          return "لازم تختار عنصر واحد على الأقل";
        }
        return issue.inclusive
          ? `لازم تختار ${limit} ${sizing?.unit ?? "عنصر"} على الأقل`
          : `لازم تختار أكتر من ${limit} ${sizing?.unit ?? "عنصر"}`;
      }
      if (issue.origin === "file") {
        return `حجم الملف صغير جداً، الحد الأدنى ${limit} بايت`;
      }
      return issue.inclusive
        ? `لازم تكون القيمة ${limit} أو أكتر`
        : `لازم تكون القيمة أكتر من ${limit}`;
    }
    case "invalid_format": {
      if (issue.format === "starts_with") {
        return `النص لازم يبدأ بـ "${issue.prefix}"`;
      }
      if (issue.format === "ends_with") {
        return `النص لازم ينتهي بـ "${issue.suffix}"`;
      }
      if (issue.format === "includes") {
        return `النص لازم يكون فيه "${issue.includes}"`;
      }
      if (issue.format === "regex") {
        return "الصيغة اللي دخلتها مش مظبوطة";
      }
      const label = FORMAT_LABELS[issue.format] ?? "القيمة";
      return `${label} مش مظبوط`;
    }
    case "not_multiple_of":
      return `الرقم لازم يكون من مضاعفات ${issue.divisor}`;
    case "unrecognized_keys":
      return `في بيانات زيادة مش معروفة: ${issue.keys.join("، ")}`;
    case "invalid_key":
      return "في حقل مش مظبوط";
    case "invalid_union":
      return "البيانات اللي دخلتها مش مظبوطة";
    case "invalid_element":
      return "في عنصر مش مظبوط في القائمة";
    default:
      return "البيانات اللي دخلتها مش مظبوطة";
  }
};
