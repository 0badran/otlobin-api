import nodemailer, { type Transporter } from "nodemailer";
import {
  ADMIN_ALERT_EMAIL_EVENTS,
  BRAND_NAME,
  BRAND_NAME_AR,
  CAIRO_TIMEZONE,
  DELIVERY_FAILURE_REASONS,
  ORDER_ISSUE_TYPES,
  type AdminAlertEmailEvent,
} from "../config/constants.ts";
import { env } from "../config/env.ts";
import { MESSAGES } from "../locales/ar.ts";
import { serviceUnavailable } from "../utils/errors.ts";
import { logger } from "../utils/logger.ts";
import { getPlatformSettingsRow } from "./cart-pricing.service.ts";

export type EmailOtpPurpose = "auth" | "register" | "email_change";

export const SMTP_TIMEOUTS_MS = {
  connectionTimeout: 5_000,
  greetingTimeout: 5_000,
  socketTimeout: 10_000,
  dnsTimeout: 5_000,
} as const;

let cachedTransporter: Transporter | null = null;

function isEmailSenderConfigured(): boolean {
  return Boolean(env.SMTP_HOST && env.EMAIL_FROM);
}

function getTransporter(): Transporter {
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      ...SMTP_TIMEOUTS_MS,
      ...(env.SMTP_USER && env.SMTP_PASS
        ? {
            auth: {
              user: env.SMTP_USER,
              pass: env.SMTP_PASS,
            },
          }
        : {}),
    });
  }
  return cachedTransporter;
}

function buildOtpEmailContent(code: string, purpose: EmailOtpPurpose) {
  let subject: string;
  let heading: string;
  let description: string;

  if (purpose === "email_change") {
    subject = `رمز تأكيد تغيير البريد الإلكتروني - ${BRAND_NAME}`;
    heading = "تأكيد البريد الإلكتروني الجديد";
    description = "استخدم الرمز التالي لتأكيد تغيير البريد الإلكتروني لحسابك:";
  } else if (purpose === "register") {
    subject = `رمز تأكيد البريد الإلكتروني - ${BRAND_NAME}`;
    heading = "تأكيد البريد الإلكتروني";
    description = "استخدم الرمز التالي لتأكيد بريدك الإلكتروني ومتابعة إنشاء حسابك:";
  } else {
    subject = `رمز تسجيل الدخول - ${BRAND_NAME}`;
    heading = "تسجيل الدخول إلى حسابك";
    description = "استخدم الرمز التالي لإتمام تسجيل الدخول إلى حسابك:";
  }

  const text = `${heading}\n${description}\n\n${code}\n\nالرمز صالح لمدة 5 دقائق. إذا لم تطلب هذا الرمز، يمكنك تجاهل هذه الرسالة.`;

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
  <body style="font-family: Arial, sans-serif; direction: rtl; text-align: right; background: #f7f7f7; padding: 24px;">
    <div style="max-width: 480px; margin: 0 auto; background: #ffffff; border-radius: 12px; padding: 28px; border: 1px solid #e5e7eb;">
      <h2 style="margin: 0 0 12px; color: #111827;">${heading}</h2>
      <p style="margin: 0 0 20px; color: #374151; line-height: 1.6;">${description}</p>
      <div style="font-size: 28px; font-weight: 700; letter-spacing: 6px; text-align: center; padding: 14px; background: #f3f4f6; border-radius: 8px; color: #111827; direction: ltr;">
        ${code}
      </div>
      <p style="margin: 20px 0 0; font-size: 13px; color: #6b7280;">
        الرمز صالح لمدة 5 دقائق فقط. إذا لم تطلب هذا الرمز، يمكنك تجاهل هذه الرسالة بأمان.
      </p>
    </div>
  </body>
</html>`;

  return { subject, text, html };
}

/**
 * Sends a 6-digit OTP via SMTP (nodemailer). In development without SMTP env keys it logs the code
 * clearly so local flows keep working; in production it fails loudly with 503 EMAIL_NOT_CONFIGURED.
 */
export async function sendEmailOtp(
  email: string,
  code: string,
  purpose: EmailOtpPurpose = "auth",
): Promise<void> {
  if (!isEmailSenderConfigured()) {
    if (env.NODE_ENV === "production") {
      throw serviceUnavailable(MESSAGES.auth.emailNotConfigured, "EMAIL_NOT_CONFIGURED");
    }
    logger.warn(
      { email, code, purpose, brand: BRAND_NAME },
      "[Email OTP Adapter] SMTP is not configured; logging OTP in development mode",
    );
    return;
  }

  const transporter = getTransporter();
  const { subject, text, html } = buildOtpEmailContent(code, purpose);

  await transporter.sendMail({
    from: env.EMAIL_FROM,
    to: email,
    subject,
    text,
    html,
  });
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export type StoreJoinDecisionEmailInput =
  | {
      decision: "approved";
      email: string;
      storeName: string;
      ownerPhone: string;
      hasDefaultPassword: boolean;
    }
  | {
      decision: "rejected";
      email: string;
      storeName: string;
      reason: string;
    };

function buildStoreJoinDecisionEmailContent(input: StoreJoinDecisionEmailInput) {
  const safeStoreName = escapeHtml(input.storeName);

  if (input.decision === "approved") {
    const safePhone = escapeHtml(input.ownerPhone);
    const passwordNote = input.hasDefaultPassword
      ? "كلمة المرور المبدئية هي رقم هاتف المالك نفسها، ويُنصح بتغييرها فور تسجيل الدخول."
      : "يمكنك تسجيل الدخول باستخدام كلمة المرور التي اخترتها عند تقديم الطلب.";

    const subject = `تم قبول طلب انضمام متجرك - ${BRAND_NAME}`;
    const heading = "مبروك! تم قبول متجرك في أطلب إن";
    const description = `تمت الموافقة على طلب انضمام متجر «${input.storeName}» ويمكنك الآن تسجيل الدخول إلى لوحة تحكم المتجر.`;
    const text = `${heading}\n${description}\n\nرقم هاتف الدخول: ${input.ownerPhone}\n${passwordNote}`;
    const html = `<!doctype html>
<html lang="ar" dir="rtl">
  <body style="font-family: Arial, sans-serif; direction: rtl; text-align: right; background: #f7f7f7; padding: 24px;">
    <div style="max-width: 520px; margin: 0 auto; background: #ffffff; border-radius: 12px; padding: 28px; border: 1px solid #e5e7eb;">
      <h2 style="margin: 0 0 12px; color: #111827;">${heading}</h2>
      <p style="margin: 0 0 16px; color: #374151; line-height: 1.7;">
        تمت الموافقة على طلب انضمام متجر <strong>${safeStoreName}</strong> ويمكنك الآن تسجيل الدخول إلى لوحة تحكم المتجر.
      </p>
      <div style="background: #f3f4f6; border-radius: 8px; padding: 14px 16px; margin: 0 0 16px; color: #111827; line-height: 1.8;">
        <div><strong>رقم هاتف الدخول:</strong> <span dir="ltr">${safePhone}</span></div>
        <div>${escapeHtml(passwordNote)}</div>
      </div>
      <p style="margin: 0; font-size: 13px; color: #6b7280;">مع تحيات فريق ${escapeHtml(BRAND_NAME)}</p>
    </div>
  </body>
</html>`;

    return { subject, text, html };
  }

  const safeReason = escapeHtml(input.reason);
  const subject = `تحديث بخصوص طلب انضمام متجرك - ${BRAND_NAME}`;
  const heading = "تعذر قبول طلب انضمام متجرك حالياً";
  const description = `نأسف لإبلاغك بأنه تعذر قبول طلب انضمام متجر «${input.storeName}» في الوقت الحالي.`;
  const text = `${heading}\n${description}\n\nالسبب: ${input.reason}\n\nيمكنك تعديل البيانات وإعادة التقديم لاحقاً.`;
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
  <body style="font-family: Arial, sans-serif; direction: rtl; text-align: right; background: #f7f7f7; padding: 24px;">
    <div style="max-width: 520px; margin: 0 auto; background: #ffffff; border-radius: 12px; padding: 28px; border: 1px solid #e5e7eb;">
      <h2 style="margin: 0 0 12px; color: #111827;">${heading}</h2>
      <p style="margin: 0 0 16px; color: #374151; line-height: 1.7;">
        نأسف لإبلاغك بأنه تعذر قبول طلب انضمام متجر <strong>${safeStoreName}</strong> في الوقت الحالي.
      </p>
      <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 14px 16px; margin: 0 0 16px; color: #991b1b; line-height: 1.7;">
        <strong>السبب:</strong> ${safeReason}
      </div>
      <p style="margin: 0; font-size: 13px; color: #6b7280;">يمكنك إعادة تقديم الطلب لاحقاً بعد استيفاء الملاحظات أعلاه. مع تحيات فريق ${escapeHtml(BRAND_NAME)}</p>
    </div>
  </body>
</html>`;

  return { subject, text, html };
}

/**
 * Best-effort notification email for store join request decisions (approved / rejected).
 * Never throws so missing SMTP settings or transient provider failures do not roll back admin decisions.
 */
export async function sendStoreJoinDecisionEmail(
  input: StoreJoinDecisionEmailInput,
): Promise<boolean> {
  if (!isEmailSenderConfigured()) {
    logger.warn(
      { email: input.email, decision: input.decision, storeName: input.storeName, brand: BRAND_NAME },
      "[Store Join Email Adapter] SMTP is not configured; decision email skipped",
    );
    return false;
  }

  try {
    const transporter = getTransporter();
    const { subject, text, html } = buildStoreJoinDecisionEmailContent(input);
    await transporter.sendMail({
      from: env.EMAIL_FROM,
      to: input.email,
      subject,
      text,
      html,
    });
    return true;
  } catch (err) {
    logger.error(
      { err, email: input.email, decision: input.decision, storeName: input.storeName },
      "[Store Join Email Adapter] Failed to send decision email",
    );
    return false;
  }
}

export type AdminAlertEmailInput =
  | {
      event: typeof ADMIN_ALERT_EMAIL_EVENTS.STORE_NO_RESPONSE;
      parentOrderId: number;
      orderNumber: string;
      stopId: number;
      stopCode: string;
      storeId: number;
      storeName: string;
      storePhone: string;
      minutesWaited: number;
      replacementAttempt: number;
      slaDeadlineAt: Date;
    }
  | {
      event: typeof ADMIN_ALERT_EMAIL_EVENTS.ORDER_CANCELLED_NO_REPLACEMENT;
      parentOrderId: number;
      orderNumber: string;
      oldStoreName: string;
      cancelReason: string | null;
    }
  | {
      event: typeof ADMIN_ALERT_EMAIL_EVENTS.STORE_JOIN_REQUEST;
      requestId: number;
      storeName: string;
      ownerPhone: string;
      categoryId: number;
      phone?: string | null;
      email?: string | null;
      ownerName?: string | null;
      addressText?: string | null;
    }
  | {
      event: typeof ADMIN_ALERT_EMAIL_EVENTS.COMMISSION_CLAIM_SUBMITTED;
      claimId: number;
      shippingCompanyId: number;
      companyName?: string | null;
      companyPhone?: string | null;
      amountPiasters: number;
      entryCount: number;
      referenceNote?: string | null;
    }
  | {
      event: typeof ADMIN_ALERT_EMAIL_EVENTS.ORDER_ISSUE_CREATED;
      issueId: number;
      parentOrderId: number;
      orderNumber: string;
      orderStopId: number | null;
      issueType: string;
      description: string;
      customerId: number;
      customerName?: string | null;
      customerPhone?: string | null;
      hasPhoto: boolean;
    }
  | {
      event: typeof ADMIN_ALERT_EMAIL_EVENTS.STORE_RELIABILITY_FLAGGED;
      storeId: number;
      storeName: string;
      receivedStops: number;
      lostStops: number;
      lostRatioPercent: number;
      windowDays: number;
    }
  | {
      event: typeof ADMIN_ALERT_EMAIL_EVENTS.MASTER_PRODUCT_DRAFT;
      masterProductId: number;
      name: string;
      barcode: string | null;
      storeId: number;
      storeName: string;
    }
  | {
      event: typeof ADMIN_ALERT_EMAIL_EVENTS.DELIVERY_FAILED;
      parentOrderId: number;
      orderNumber: string;
      driverId: number;
      reason: string;
      note?: string;
      deliveryFeePaidByCustomer: boolean;
      customerAutoBanned: boolean;
      addedDebtPiasters: number;
      returningStopsCount: number;
    }
  | {
      event: typeof ADMIN_ALERT_EMAIL_EVENTS.GEOFENCE_SOFT_WARNING;
      parentOrderId: number;
      orderNumber: string;
      stopId: number;
      stopCode: string;
      storeName: string;
      driverId: number;
      distanceMeters: number;
      arrivalType: "pickup" | "return";
    };

type AlertPriority = "urgent" | "high" | "warning";

const PRIORITY_STYLES: Record<AlertPriority, { label: string; bg: string; color: string; border: string }> = {
  urgent: { label: "عاجل", bg: "#fef2f2", color: "#991b1b", border: "#fecaca" },
  high: { label: "مرتفع", bg: "#fff7ed", color: "#9a3412", border: "#fed7aa" },
  warning: { label: "تنبيه", bg: "#eff6ff", color: "#1e40af", border: "#bfdbfe" },
};

const ISSUE_TYPE_LABELS: Record<string, string> = {
  [ORDER_ISSUE_TYPES.MISSING_ITEM]: "صنف مفقود",
  [ORDER_ISSUE_TYPES.DAMAGED]: "منتج تالف",
  [ORDER_ISSUE_TYPES.EXPIRED]: "منتهي الصلاحية",
  [ORDER_ISSUE_TYPES.WRONG_ITEM]: "صنف خاطئ",
};

const DELIVERY_FAILURE_LABELS: Record<string, string> = {
  [DELIVERY_FAILURE_REASONS.CUSTOMER_REFUSED]: "رفض العميل استلام الطلب",
  [DELIVERY_FAILURE_REASONS.CUSTOMER_NO_ANSWER]: "تعذر الوصول إلى العميل",
  [DELIVERY_FAILURE_REASONS.DRIVER_ISSUE]: "مشكلة لدى المندوب",
  [DELIVERY_FAILURE_REASONS.STORE_ISSUE]: "مشكلة لدى المتجر",
  [DELIVERY_FAILURE_REASONS.OTHER]: "سبب آخر",
};

function formatEgp(piasters: number): string {
  return `${(piasters / 100).toFixed(2)} ج.م`;
}

function formatCairoTimestamp(date: Date): string {
  return new Intl.DateTimeFormat("ar-EG", {
    timeZone: CAIRO_TIMEZONE,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

interface AlertDetailRow {
  label: string;
  value: string;
  ltr?: boolean;
}

interface BuiltAlertSpec {
  priority: AlertPriority;
  subject: string;
  heading: string;
  description: string;
  rows: AlertDetailRow[];
}

function buildAdminAlertSpec(input: AdminAlertEmailInput): BuiltAlertSpec {
  switch (input.event) {
    case ADMIN_ALERT_EMAIL_EVENTS.STORE_NO_RESPONSE:
      return {
        priority: "urgent",
        subject: `[عاجل] متجر لم يرد على الطلب ${input.orderNumber} - ${BRAND_NAME_AR}`,
        heading: "تأخر متجر في الرد على طلب",
        description: `لم يقم المتجر «${input.storeName}» بالرد على المحطة ${input.stopCode} ضمن مهلة الرد المحددة (${input.minutesWaited} دقيقة انتظار). يرجى مراجعة المحطة وتحويلها لمتجر بديل إن لزم.`,
        rows: [
          { label: "رقم الطلب", value: input.orderNumber, ltr: true },
          { label: "كود المحطة", value: input.stopCode, ltr: true },
          { label: "المتجر", value: `${input.storeName} (#${input.storeId})` },
          { label: "هاتف المتجر", value: input.storePhone, ltr: true },
          { label: "مدة الانتظار", value: `${input.minutesWaited} دقيقة` },
          { label: "محاولة الاستبدال", value: String(input.replacementAttempt) },
          { label: "المهلة انتهت في", value: formatCairoTimestamp(input.slaDeadlineAt) },
        ],
      };

    case ADMIN_ALERT_EMAIL_EVENTS.ORDER_CANCELLED_NO_REPLACEMENT:
      return {
        priority: "urgent",
        subject: `[عاجل] إلغاء الطلب ${input.orderNumber} لعدم توفر متجر بديل - ${BRAND_NAME_AR}`,
        heading: "إلغاء طلب بالكامل لعدم توفر متجر بديل",
        description: `تم إلغاء الطلب ${input.orderNumber} بالكامل بعد خروج المتجر «${input.oldStoreName}» وعدم توفر متجر بديل يغطي الأصناف المطلوبة.`,
        rows: [
          { label: "رقم الطلب", value: input.orderNumber, ltr: true },
          { label: "معرّف الطلب", value: `#${input.parentOrderId}`, ltr: true },
          { label: "المتجر الأخير", value: input.oldStoreName },
          { label: "سبب الإلغاء", value: input.cancelReason ?? "غير محدد" },
        ],
      };

    case ADMIN_ALERT_EMAIL_EVENTS.STORE_JOIN_REQUEST: {
      const rows: AlertDetailRow[] = [
        { label: "رقم الطلب", value: `#${input.requestId}`, ltr: true },
        { label: "اسم المتجر", value: input.storeName },
        { label: "معرّف التصنيف", value: `#${input.categoryId}`, ltr: true },
        { label: "هاتف المالك", value: input.ownerPhone, ltr: true },
      ];
      if (input.ownerName) rows.push({ label: "اسم المالك", value: input.ownerName });
      if (input.phone) rows.push({ label: "هاتف المتجر", value: input.phone, ltr: true });
      if (input.email) rows.push({ label: "البريد الإلكتروني", value: input.email, ltr: true });
      if (input.addressText) rows.push({ label: "العنوان", value: input.addressText });
      return {
        priority: "warning",
        subject: `طلب انضمام متجر جديد: ${input.storeName} - ${BRAND_NAME_AR}`,
        heading: "طلب انضمام متجر جديد",
        description: `تم تقديم طلب انضمام جديد للمتجر «${input.storeName}» وهو بانتظار المراجعة والموافقة أو الرفض من لوحة الإدارة.`,
        rows,
      };
    }

    case ADMIN_ALERT_EMAIL_EVENTS.COMMISSION_CLAIM_SUBMITTED: {
      const rows: AlertDetailRow[] = [
        { label: "رقم المطالبة", value: `#${input.claimId}`, ltr: true },
        {
          label: "شركة الشحن",
          value: input.companyName
            ? `${input.companyName} (#${input.shippingCompanyId})`
            : `#${input.shippingCompanyId}`,
        },
      ];
      if (input.companyPhone) {
        rows.push({ label: "هاتف الشركة", value: input.companyPhone, ltr: true });
      }
      rows.push(
        { label: "المبلغ المطالب به", value: formatEgp(input.amountPiasters) },
        { label: "عدد القيود المشمولة", value: String(input.entryCount) },
      );
      if (input.referenceNote) {
        rows.push({ label: "ملاحظة/مرجع التحويل", value: input.referenceNote });
      }
      return {
        priority: "high",
        subject: `مطالبة تسوية عمولة جديدة (${formatEgp(input.amountPiasters)}) - ${BRAND_NAME_AR}`,
        heading: "تقديم مطالبة تسوية عمولة جديدة",
        description: "أرسلت شركة شحن مطالبة تسوية عمولات جديدة وبانتظار مراجعة التحويل واعتمادها أو رفضها.",
        rows,
      };
    }

    case ADMIN_ALERT_EMAIL_EVENTS.ORDER_ISSUE_CREATED: {
      const issueLabel = ISSUE_TYPE_LABELS[input.issueType] ?? input.issueType;
      const rows: AlertDetailRow[] = [
        { label: "رقم الشكوى", value: `#${input.issueId}`, ltr: true },
        { label: "رقم الطلب", value: input.orderNumber, ltr: true },
        { label: "نوع المشكلة", value: issueLabel },
        { label: "الوصف", value: input.description },
        {
          label: "العميل",
          value: input.customerName ? `${input.customerName} (#${input.customerId})` : `#${input.customerId}`,
        },
      ];
      if (input.customerPhone) {
        rows.push({ label: "هاتف العميل", value: input.customerPhone, ltr: true });
      }
      if (input.orderStopId !== null) {
        rows.push({ label: "معرّف المحطة", value: `#${input.orderStopId}`, ltr: true });
      }
      rows.push({ label: "صورة مرفقة", value: input.hasPhoto ? "نعم" : "لا" });
      return {
        priority: "high",
        subject: `شكوى عميل جديدة على الطلب ${input.orderNumber} - ${BRAND_NAME_AR}`,
        heading: "تسجيل شكوى عميل جديدة",
        description: `أبلغ العميل عن مشكلة (${issueLabel}) في الطلب ${input.orderNumber}.`,
        rows,
      };
    }

    case ADMIN_ALERT_EMAIL_EVENTS.STORE_RELIABILITY_FLAGGED:
      return {
        priority: "high",
        subject: `تحذير أداء متجر: ${input.storeName} (${input.lostRatioPercent}%) - ${BRAND_NAME_AR}`,
        heading: "تحذير أسبوعي عن متجر غير مستقر",
        description: `المتجر «${input.storeName}» رفض أو لم يُتم ${input.lostStops} من أصل ${input.receivedStops} طلب خلال آخر ${input.windowDays} أيام (${input.lostRatioPercent}%).`,
        rows: [
          { label: "المتجر", value: `${input.storeName} (#${input.storeId})` },
          { label: "إجمالي الطلبات المستلمة", value: String(input.receivedStops) },
          { label: "الطلبات المفقودة", value: String(input.lostStops) },
          { label: "نسبة الفقد", value: `${input.lostRatioPercent}%`, ltr: true },
          { label: "فترة القياس", value: `${input.windowDays} أيام` },
        ],
      };

    case ADMIN_ALERT_EMAIL_EVENTS.MASTER_PRODUCT_DRAFT:
      return {
        priority: "warning",
        subject: `مسودة منتج جديد في الكتالوج: ${input.name} - ${BRAND_NAME_AR}`,
        heading: "مسودة منتج جديد بانتظار المراجعة",
        description: `أضاف المتجر «${input.storeName}» مسودة منتج جديد إلى الكتالوج الرئيسي للمراجعة والاعتماد.`,
        rows: [
          { label: "معرّف المسودة", value: `#${input.masterProductId}`, ltr: true },
          { label: "اسم المنتج", value: input.name },
          { label: "الباركود", value: input.barcode ?? "غير متوفر", ltr: Boolean(input.barcode) },
          { label: "المتجر المرسِل", value: `${input.storeName} (#${input.storeId})` },
        ],
      };

    case ADMIN_ALERT_EMAIL_EVENTS.DELIVERY_FAILED: {
      const reasonLabel = DELIVERY_FAILURE_LABELS[input.reason] ?? input.reason;
      const rows: AlertDetailRow[] = [
        { label: "رقم الطلب", value: input.orderNumber, ltr: true },
        { label: "معرّف المندوب", value: `#${input.driverId}`, ltr: true },
        { label: "سبب الفشل", value: reasonLabel },
        { label: "عدد المحطات المرتجعة", value: String(input.returningStopsCount) },
        { label: "دفع العميل رسوم التوصيل؟", value: input.deliveryFeePaidByCustomer ? "نعم" : "لا" },
        { label: "المديونية المضافة", value: formatEgp(input.addedDebtPiasters) },
        { label: "حظر العميل تلقائياً؟", value: input.customerAutoBanned ? "نعم (تجاوز الحد المسموح)" : "لا" },
      ];
      if (input.note) rows.push({ label: "ملاحظة المندوب", value: input.note });
      return {
        priority: input.customerAutoBanned ? "urgent" : "high",
        subject: `${input.customerAutoBanned ? "[حظر تلقائي] " : ""}فشل توصيل الطلب ${input.orderNumber} - ${BRAND_NAME_AR}`,
        heading: input.customerAutoBanned
          ? "فشل توصيل الطلب وحظر العميل تلقائياً"
          : "فشل توصيل طلب",
        description: `تعذر تسليم الطلب ${input.orderNumber} (${reasonLabel}) وبدأت عملية الإرجاع للمتاجر.`,
        rows,
      };
    }

    case ADMIN_ALERT_EMAIL_EVENTS.GEOFENCE_SOFT_WARNING: {
      const arrivalLabel = input.arrivalType === "return" ? "إرجاع للمتجر" : "استلام من المتجر";
      return {
        priority: "warning",
        subject: `تنبيه نطاق جغرافي (${arrivalLabel}) - طلب ${input.orderNumber} - ${BRAND_NAME_AR}`,
        heading: "وصول سائق خارج النطاق الجغرافي",
        description: `أكد المندوب الوصول للمحطة ${input.stopCode} (${arrivalLabel}) من مسافة ${input.distanceMeters} متر من موقع المتجر.`,
        rows: [
          { label: "رقم الطلب", value: input.orderNumber, ltr: true },
          { label: "كود المحطة", value: input.stopCode, ltr: true },
          { label: "نوع الوصول", value: arrivalLabel },
          { label: "المتجر", value: input.storeName },
          { label: "معرّف المندوب", value: `#${input.driverId}`, ltr: true },
          { label: "المسافة المسجّلة", value: `${input.distanceMeters} متر` },
        ],
      };
    }
  }
}

/**
 * Generates a unified Arabic RTL email payload (subject, text, html) for any admin alert event.
 * Every dynamic value is escaped with `escapeHtml` to prevent HTML injection / XSS.
 */
export function buildAdminAlertEmailContent(
  input: AdminAlertEmailInput,
  now: Date = new Date(),
): { subject: string; text: string; html: string } {
  const spec = buildAdminAlertSpec(input);
  const badge = PRIORITY_STYLES[spec.priority];
  const cairoTime = formatCairoTimestamp(now);

  const textLines = [
    `[${badge.label}] ${spec.heading}`,
    spec.description,
    "",
    ...spec.rows.map((row) => `${row.label}: ${row.value}`),
    "",
    `الوقت (القاهرة): ${cairoTime}`,
    `— فريق ${BRAND_NAME_AR}`,
  ];
  const text = textLines.join("\n");

  const tableRowsHtml = spec.rows
    .map((row) => {
      const safeLabel = escapeHtml(row.label);
      const safeValue = escapeHtml(row.value);
      const valueHtml = row.ltr ? `<span dir="ltr">${safeValue}</span>` : safeValue;
      return `<tr>
          <td style="padding: 10px 12px; border-bottom: 1px solid #e5e7eb; color: #4b5563; font-weight: 600; width: 38%;">${safeLabel}</td>
          <td style="padding: 10px 12px; border-bottom: 1px solid #e5e7eb; color: #111827;">${valueHtml}</td>
        </tr>`;
    })
    .join("\n");

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
  <body style="font-family: Arial, sans-serif; direction: rtl; text-align: right; background: #f3f4f6; padding: 24px; margin: 0;">
    <div style="max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 12px; padding: 28px; border: 1px solid #e5e7eb;">
      <div style="margin-bottom: 14px;">
        <span style="display: inline-block; padding: 4px 12px; border-radius: 9999px; font-size: 12px; font-weight: 700; background: ${badge.bg}; color: ${badge.color}; border: 1px solid ${badge.border};">
          ${escapeHtml(badge.label)}
        </span>
      </div>
      <h2 style="margin: 0 0 10px; color: #111827; font-size: 20px;">${escapeHtml(spec.heading)}</h2>
      <p style="margin: 0 0 20px; color: #374151; line-height: 1.7; font-size: 14px;">${escapeHtml(spec.description)}</p>
      <table style="width: 100%; border-collapse: collapse; background: #f9fafb; border-radius: 8px; overflow: hidden; border: 1px solid #e5e7eb; font-size: 14px;">
        <tbody>
          ${tableRowsHtml}
        </tbody>
      </table>
      <p style="margin: 20px 0 0; font-size: 12px; color: #6b7280; line-height: 1.6;">
        الوقت (بتوقيت القاهرة): ${escapeHtml(cairoTime)}<br />
        هذا تنبيه تلقائي من لوحة إدارة ${escapeHtml(BRAND_NAME_AR)} (${escapeHtml(BRAND_NAME)}).
      </p>
    </div>
  </body>
</html>`;

  return { subject: spec.subject, text, html };
}

export interface AdminAlertEmailDeps {
  getSettings?: () => Promise<{
    adminAlertEmails: string[];
    adminAlertEmailEvents: AdminAlertEmailEvent[];
  }>;
  isConfigured?: () => boolean;
  sendMail?: (mail: {
    from: string;
    to: string[];
    subject: string;
    text: string;
    html: string;
  }) => Promise<unknown>;
  now?: () => Date;
}

/**
 * Best-effort email alert sender for admin operations.
 * Reads recipients and enabled events strictly from `platform_settings` (no `.env` fallback).
 * Never throws so missing SMTP settings or transient failures do not affect business flows.
 */
export async function sendAdminAlertEmail(
  input: AdminAlertEmailInput,
  deps?: AdminAlertEmailDeps,
): Promise<boolean> {
  try {
    const settings = deps?.getSettings
      ? await deps.getSettings()
      : await getPlatformSettingsRow();

    if (
      !settings.adminAlertEmailEvents.includes(input.event) ||
      settings.adminAlertEmails.length === 0
    ) {
      return false;
    }

    const configured = deps?.isConfigured ? deps.isConfigured() : isEmailSenderConfigured();
    if (!configured) {
      logger.warn(
        {
          event: input.event,
          recipientsCount: settings.adminAlertEmails.length,
          brand: BRAND_NAME,
        },
        "[Admin Alert Email Adapter] SMTP is not configured; alert email skipped",
      );
      return false;
    }

    const { subject, text, html } = buildAdminAlertEmailContent(
      input,
      deps?.now ? deps.now() : new Date(),
    );
    const mail = {
      from: env.EMAIL_FROM,
      to: settings.adminAlertEmails,
      subject,
      text,
      html,
    };

    if (deps?.sendMail) {
      await deps.sendMail(mail);
    } else {
      await getTransporter().sendMail(mail);
    }
    return true;
  } catch (err) {
    logger.error(
      { err, event: input.event },
      "[Admin Alert Email Adapter] Failed to send admin alert email",
    );
    return false;
  }
}
