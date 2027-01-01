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

export type EmailChannel = "otp" | "info";

export const EMAIL_HTTP_TIMEOUT_MS = 10_000;

export const SMTP_TIMEOUTS_MS = {
  connectionTimeout: 5_000,
  greetingTimeout: 5_000,
  socketTimeout: 10_000,
  dnsTimeout: 5_000,
} as const;

export interface EmailProviderConfig {
  EMAIL_PROVIDER: "resend" | "smtp";
  RESEND_API_KEY: string;
  OTP_FROM_EMAIL: string;
  SUPPORT_EMAIL: string;
  SMTP_HOST: string;
  SMTP_PORT: number;
  SMTP_SECURE: boolean | undefined;
  SMTP_USER: string;
  SMTP_PASSWORD: string;
}

export interface EmailMessage {
  from: string;
  to: string | string[];
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
}

let cachedTransporter: Transporter | null = null;

/**
 * Resolves whether SMTP should use implicit TLS.
 * When `SMTP_SECURE` is omitted, port 465 defaults to `true` and all other ports to `false`.
 */
export function resolveSmtpSecure(
  config: Pick<EmailProviderConfig, "SMTP_SECURE" | "SMTP_PORT"> = env,
): boolean {
  return config.SMTP_SECURE ?? config.SMTP_PORT === 465;
}

/**
 * Resolves the sender `From` header per channel:
 * - `otp` uses `OTP_FROM_EMAIL`
 * - `info` uses `SUPPORT_EMAIL` formatted as `EngZz <email>` (or verbatim if it already includes `<`)
 */
export function resolveFromAddress(
  channel: EmailChannel,
  config: Pick<EmailProviderConfig, "OTP_FROM_EMAIL" | "SUPPORT_EMAIL"> = env,
): string {
  if (channel === "otp") {
    return config.OTP_FROM_EMAIL.trim();
  }
  const support = config.SUPPORT_EMAIL.trim();
  if (!support) {
    return "";
  }
  return support.includes("<") ? support : `${BRAND_NAME} <${support}>`;
}

export function isEmailSenderConfigured(
  channel: EmailChannel,
  config: EmailProviderConfig = env,
): boolean {
  const from = resolveFromAddress(channel, config);
  if (!from) {
    return false;
  }
  if (config.EMAIL_PROVIDER === "resend") {
    return Boolean(config.RESEND_API_KEY.trim());
  }
  return Boolean(config.SMTP_HOST.trim());
}

function getTransporter(): Transporter {
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: resolveSmtpSecure(env),
      ...SMTP_TIMEOUTS_MS,
      ...(env.SMTP_USER && env.SMTP_PASSWORD
        ? {
            auth: {
              user: env.SMTP_USER,
              pass: env.SMTP_PASSWORD,
            },
          }
        : {}),
    });
  }
  return cachedTransporter;
}

export interface ResendApiDeps {
  apiKey?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/**
 * Sends an email via Resend's HTTPS REST API using the built-in `fetch`.
 * Throws a descriptive error on non-2xx responses without leaking the API key.
 */
export async function sendViaResendApi(
  mail: EmailMessage,
  deps?: ResendApiDeps,
): Promise<unknown> {
  const apiKey = (deps?.apiKey ?? env.RESEND_API_KEY).trim();
  if (!apiKey) {
    throw new Error("Resend API key is not configured");
  }

  const fetchImpl = deps?.fetchImpl ?? fetch;
  const timeoutMs = deps?.timeoutMs ?? EMAIL_HTTP_TIMEOUT_MS;
  const to = Array.isArray(mail.to) ? mail.to : [mail.to];

  const payload: Record<string, unknown> = {
    from: mail.from,
    to,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
  };
  if (mail.replyTo) {
    payload.reply_to = mail.replyTo;
  }

  const response = await fetchImpl("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    let detail = "";
    try {
      const text = await response.text();
      if (text) {
        try {
          const parsed = JSON.parse(text) as { message?: unknown; name?: unknown };
          const msg = typeof parsed.message === "string" ? parsed.message : "";
          const name = typeof parsed.name === "string" ? parsed.name : "";
          detail = msg || name || text.slice(0, 200);
        } catch {
          detail = text.slice(0, 200);
        }
      }
    } catch {
      detail = "";
    }
    const sanitized = detail.replaceAll(apiKey, "[REDACTED]");
    throw new Error(
      sanitized
        ? `Resend API error (${response.status}): ${sanitized}`
        : `Resend API error (${response.status})`,
    );
  }

  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

export interface DispatchEmailDeps {
  provider?: EmailProviderConfig["EMAIL_PROVIDER"];
  sendResend?: (mail: EmailMessage) => Promise<unknown>;
  sendSmtp?: (mail: EmailMessage) => Promise<unknown>;
}

/**
 * Dispatches an email through the configured provider (`resend` HTTPS API or `smtp`).
 */
export async function dispatchEmail(
  mail: EmailMessage,
  deps?: DispatchEmailDeps,
): Promise<unknown> {
  const provider = deps?.provider ?? env.EMAIL_PROVIDER;
  if (provider === "resend") {
    return deps?.sendResend ? deps.sendResend(mail) : sendViaResendApi(mail);
  }
  return deps?.sendSmtp ? deps.sendSmtp(mail) : getTransporter().sendMail(mail);
}

function buildOtpEmailContent(code: string, purpose: EmailOtpPurpose) {
  let subject: string;
  let heading: string;
  let description: string;

  if (purpose === "email_change") {
    subject = `كود تأكيد تغيير الإيميل - ${BRAND_NAME}`;
    heading = "تأكيد الإيميل الجديد";
    description = "استخدم الكود ده عشان تأكد تغيير الإيميل بتاع حسابك:";
  } else if (purpose === "register") {
    subject = `كود تأكيد الإيميل - ${BRAND_NAME}`;
    heading = "تأكيد الإيميل";
    description = "استخدم الكود ده عشان تأكد إيميلك وتكمل إنشاء حسابك:";
  } else {
    subject = `كود تسجيل الدخول - ${BRAND_NAME}`;
    heading = "تسجيل الدخول لحسابك";
    description = "استخدم الكود ده عشان تكمل تسجيل الدخول لحسابك:";
  }

  const text = `${heading}\n${description}\n\n${code}\n\nالكود شغال لمدة 5 دقايق بس. لو مش إنت اللي طلبت الكود ده، عادي تجاهل الرسالة.`;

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
        الكود شغال لمدة 5 دقايق بس. لو مش إنت اللي طلبت الكود ده، عادي تجاهل الرسالة.
      </p>
    </div>
  </body>
</html>`;

  return { subject, text, html };
}

/**
 * Sends a 6-digit OTP via the configured email provider (`resend` or `smtp`) on the `otp` channel.
 * In development without email env keys it logs the code clearly so local flows keep working;
 * in production it fails loudly with 503 EMAIL_NOT_CONFIGURED.
 */
export async function sendEmailOtp(
  email: string,
  code: string,
  purpose: EmailOtpPurpose = "auth",
): Promise<void> {
  if (!isEmailSenderConfigured("otp")) {
    if (env.NODE_ENV === "production") {
      throw serviceUnavailable(MESSAGES.auth.emailNotConfigured, "EMAIL_NOT_CONFIGURED");
    }
    logger.warn(
      { email, code, purpose, provider: env.EMAIL_PROVIDER, brand: BRAND_NAME },
      "[Email OTP Adapter] Email provider is not configured; logging OTP in development mode",
    );
    return;
  }

  const { subject, text, html } = buildOtpEmailContent(code, purpose);

  await dispatchEmail({
    from: resolveFromAddress("otp"),
    to: email,
    replyTo: env.SUPPORT_EMAIL || undefined,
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
      ? "كلمة السر المبدئية هي رقم موبايل صاحب المحل نفسه، والأحسن تغيّرها أول ما تسجل دخول."
      : "تقدر تسجل دخول بكلمة السر اللي اخترتها وإنت بتقدم الطلب.";

    const subject = `مبروك! طلب انضمام محلك اتقبل - ${BRAND_NAME}`;
    const heading = `مبروك! محلك اتقبل في ${BRAND_NAME_AR}`;
    const description = `وافقنا على طلب انضمام محل «${input.storeName}» وتقدر دلوقتي تسجل دخول على لوحة تحكم المحل.`;
    const text = `${heading}\n${description}\n\nرقم موبايل الدخول: ${input.ownerPhone}\n${passwordNote}`;
    const html = `<!doctype html>
<html lang="ar" dir="rtl">
  <body style="font-family: Arial, sans-serif; direction: rtl; text-align: right; background: #f7f7f7; padding: 24px;">
    <div style="max-width: 520px; margin: 0 auto; background: #ffffff; border-radius: 12px; padding: 28px; border: 1px solid #e5e7eb;">
      <h2 style="margin: 0 0 12px; color: #111827;">${heading}</h2>
      <p style="margin: 0 0 16px; color: #374151; line-height: 1.7;">
        وافقنا على طلب انضمام محل <strong>${safeStoreName}</strong> وتقدر دلوقتي تسجل دخول على لوحة تحكم المحل.
      </p>
      <div style="background: #f3f4f6; border-radius: 8px; padding: 14px 16px; margin: 0 0 16px; color: #111827; line-height: 1.8;">
        <div><strong>رقم موبايل الدخول:</strong> <span dir="ltr">${safePhone}</span></div>
        <div>${escapeHtml(passwordNote)}</div>
      </div>
      <p style="margin: 0; font-size: 13px; color: #6b7280;">مع تحيات فريق ${escapeHtml(BRAND_NAME)}</p>
    </div>
  </body>
</html>`;

    return { subject, text, html };
  }

  const safeReason = escapeHtml(input.reason);
  const subject = `تحديث بخصوص طلب انضمام محلك - ${BRAND_NAME}`;
  const heading = "معرفناش نقبل طلب انضمام محلك دلوقتي";
  const description = `للأسف معرفناش نقبل طلب انضمام محل «${input.storeName}» في الوقت الحالي.`;
  const text = `${heading}\n${description}\n\nالسبب: ${input.reason}\n\nتقدر تعدّل البيانات وتقدّم تاني بعدين.`;
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
  <body style="font-family: Arial, sans-serif; direction: rtl; text-align: right; background: #f7f7f7; padding: 24px;">
    <div style="max-width: 520px; margin: 0 auto; background: #ffffff; border-radius: 12px; padding: 28px; border: 1px solid #e5e7eb;">
      <h2 style="margin: 0 0 12px; color: #111827;">${heading}</h2>
      <p style="margin: 0 0 16px; color: #374151; line-height: 1.7;">
        للأسف معرفناش نقبل طلب انضمام محل <strong>${safeStoreName}</strong> في الوقت الحالي.
      </p>
      <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 14px 16px; margin: 0 0 16px; color: #991b1b; line-height: 1.7;">
        <strong>السبب:</strong> ${safeReason}
      </div>
      <p style="margin: 0; font-size: 13px; color: #6b7280;">تقدر تعدّل الملاحظات وتقدّم الطلب تاني بعدين. مع تحيات فريق ${escapeHtml(BRAND_NAME)}</p>
    </div>
  </body>
</html>`;

  return { subject, text, html };
}

/**
 * Best-effort notification email for store join request decisions (approved / rejected).
 * Sent on the `info` channel (`SUPPORT_EMAIL`). Never throws so missing email settings
 * or transient provider failures do not roll back admin decisions.
 */
export async function sendStoreJoinDecisionEmail(
  input: StoreJoinDecisionEmailInput,
): Promise<boolean> {
  if (!isEmailSenderConfigured("info")) {
    logger.warn(
      {
        email: input.email,
        decision: input.decision,
        storeName: input.storeName,
        provider: env.EMAIL_PROVIDER,
        brand: BRAND_NAME,
      },
      "[Store Join Email Adapter] Email provider is not configured; decision email skipped",
    );
    return false;
  }

  try {
    const { subject, text, html } = buildStoreJoinDecisionEmailContent(input);
    await dispatchEmail({
      from: resolveFromAddress("info"),
      to: input.email,
      replyTo: env.SUPPORT_EMAIL || undefined,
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
  [ORDER_ISSUE_TYPES.MISSING_ITEM]: "صنف ناقص",
  [ORDER_ISSUE_TYPES.DAMAGED]: "منتج تالف",
  [ORDER_ISSUE_TYPES.EXPIRED]: "منتهي الصلاحية",
  [ORDER_ISSUE_TYPES.WRONG_ITEM]: "صنف غلط",
};

const DELIVERY_FAILURE_LABELS: Record<string, string> = {
  [DELIVERY_FAILURE_REASONS.CUSTOMER_REFUSED]: "العميل رفض يستلم الطلب",
  [DELIVERY_FAILURE_REASONS.CUSTOMER_NO_ANSWER]: "معرفناش نوصل للعميل",
  [DELIVERY_FAILURE_REASONS.DRIVER_ISSUE]: "مشكلة عند المندوب",
  [DELIVERY_FAILURE_REASONS.STORE_ISSUE]: "مشكلة عند المحل",
  [DELIVERY_FAILURE_REASONS.OTHER]: "سبب تاني",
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
        subject: `[عاجل] محل ماردش على الطلب ${input.orderNumber} - ${BRAND_NAME_AR}`,
        heading: "محل اتأخر في الرد على طلب",
        description: `محل «${input.storeName}» ماردش على المحطة ${input.stopCode} في مهلة الرد (${input.minutesWaited} دقيقة انتظار). راجع المحطة وحوّلها لمحل بديل لو لزم.`,
        rows: [
          { label: "رقم الطلب", value: input.orderNumber, ltr: true },
          { label: "كود المحطة", value: input.stopCode, ltr: true },
          { label: "المحل", value: `${input.storeName} (#${input.storeId})` },
          { label: "موبايل المحل", value: input.storePhone, ltr: true },
          { label: "مدة الانتظار", value: `${input.minutesWaited} دقيقة` },
          { label: "محاولة الاستبدال", value: String(input.replacementAttempt) },
          { label: "المهلة خلصت في", value: formatCairoTimestamp(input.slaDeadlineAt) },
        ],
      };

    case ADMIN_ALERT_EMAIL_EVENTS.ORDER_CANCELLED_NO_REPLACEMENT:
      return {
        priority: "urgent",
        subject: `[عاجل] الطلب ${input.orderNumber} اتلغى عشان مفيش محل بديل - ${BRAND_NAME_AR}`,
        heading: "الطلب اتلغى كله عشان مفيش محل بديل",
        description: `الطلب ${input.orderNumber} اتلغى كله بعد ما محل «${input.oldStoreName}» طلع ومفيش محل بديل يغطي الأصناف المطلوبة.`,
        rows: [
          { label: "رقم الطلب", value: input.orderNumber, ltr: true },
          { label: "معرّف الطلب", value: `#${input.parentOrderId}`, ltr: true },
          { label: "آخر محل", value: input.oldStoreName },
          { label: "سبب الإلغاء", value: input.cancelReason ?? "مش متحدد" },
        ],
      };

    case ADMIN_ALERT_EMAIL_EVENTS.STORE_JOIN_REQUEST: {
      const rows: AlertDetailRow[] = [
        { label: "رقم الطلب", value: `#${input.requestId}`, ltr: true },
        { label: "اسم المحل", value: input.storeName },
        { label: "معرّف القسم", value: `#${input.categoryId}`, ltr: true },
        { label: "موبايل صاحب المحل", value: input.ownerPhone, ltr: true },
      ];
      if (input.ownerName) rows.push({ label: "اسم صاحب المحل", value: input.ownerName });
      if (input.phone) rows.push({ label: "موبايل المحل", value: input.phone, ltr: true });
      if (input.email) rows.push({ label: "الإيميل", value: input.email, ltr: true });
      if (input.addressText) rows.push({ label: "العنوان", value: input.addressText });
      return {
        priority: "warning",
        subject: `طلب انضمام محل جديد: ${input.storeName} - ${BRAND_NAME_AR}`,
        heading: "طلب انضمام محل جديد",
        description: `جالنا طلب انضمام جديد لمحل «${input.storeName}» ومستني المراجعة من لوحة الإدارة.`,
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
        rows.push({ label: "موبايل الشركة", value: input.companyPhone, ltr: true });
      }
      rows.push(
        { label: "المبلغ المطلوب", value: formatEgp(input.amountPiasters) },
        { label: "عدد العمليات", value: String(input.entryCount) },
      );
      if (input.referenceNote) {
        rows.push({ label: "ملاحظة/مرجع التحويل", value: input.referenceNote });
      }
      return {
        priority: "high",
        subject: `مطالبة تسوية عمولة جديدة (${formatEgp(input.amountPiasters)}) - ${BRAND_NAME_AR}`,
        heading: "مطالبة تسوية عمولة جديدة",
        description: "شركة شحن بعتت مطالبة تسوية عمولات جديدة ومستنية مراجعة التحويل واعتمادها أو رفضها.",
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
        rows.push({ label: "موبايل العميل", value: input.customerPhone, ltr: true });
      }
      if (input.orderStopId !== null) {
        rows.push({ label: "معرّف المحطة", value: `#${input.orderStopId}`, ltr: true });
      }
      rows.push({ label: "في صورة مرفقة؟", value: input.hasPhoto ? "أيوه" : "لأ" });
      return {
        priority: "high",
        subject: `شكوى عميل جديدة على الطلب ${input.orderNumber} - ${BRAND_NAME_AR}`,
        heading: "شكوى عميل جديدة",
        description: `العميل بلّغ عن مشكلة (${issueLabel}) في الطلب ${input.orderNumber}.`,
        rows,
      };
    }

    case ADMIN_ALERT_EMAIL_EVENTS.STORE_RELIABILITY_FLAGGED:
      return {
        priority: "high",
        subject: `تحذير أداء محل: ${input.storeName} (${input.lostRatioPercent}%) - ${BRAND_NAME_AR}`,
        heading: "تحذير أسبوعي عن محل مش مستقر",
        description: `محل «${input.storeName}» رفض أو مكملش ${input.lostStops} من ${input.receivedStops} طلب في آخر ${input.windowDays} أيام (${input.lostRatioPercent}%).`,
        rows: [
          { label: "المحل", value: `${input.storeName} (#${input.storeId})` },
          { label: "إجمالي الطلبات اللي وصلته", value: String(input.receivedStops) },
          { label: "الطلبات اللي ضاعت", value: String(input.lostStops) },
          { label: "نسبة الفقد", value: `${input.lostRatioPercent}%`, ltr: true },
          { label: "فترة القياس", value: `${input.windowDays} أيام` },
        ],
      };

    case ADMIN_ALERT_EMAIL_EVENTS.MASTER_PRODUCT_DRAFT:
      return {
        priority: "warning",
        subject: `مسودة منتج جديد في الكتالوج: ${input.name} - ${BRAND_NAME_AR}`,
        heading: "مسودة منتج جديد مستنية المراجعة",
        description: `محل «${input.storeName}» ضاف مسودة منتج جديد للكتالوج الرئيسي ومستنية المراجعة والاعتماد.`,
        rows: [
          { label: "معرّف المسودة", value: `#${input.masterProductId}`, ltr: true },
          { label: "اسم المنتج", value: input.name },
          { label: "الباركود", value: input.barcode ?? "مش متوفر", ltr: Boolean(input.barcode) },
          { label: "المحل اللي بعتها", value: `${input.storeName} (#${input.storeId})` },
        ],
      };

    case ADMIN_ALERT_EMAIL_EVENTS.DELIVERY_FAILED: {
      const reasonLabel = DELIVERY_FAILURE_LABELS[input.reason] ?? input.reason;
      const rows: AlertDetailRow[] = [
        { label: "رقم الطلب", value: input.orderNumber, ltr: true },
        { label: "معرّف المندوب", value: `#${input.driverId}`, ltr: true },
        { label: "سبب الفشل", value: reasonLabel },
        { label: "عدد المحطات المرتجعة", value: String(input.returningStopsCount) },
        { label: "العميل دفع رسوم التوصيل؟", value: input.deliveryFeePaidByCustomer ? "أيوه" : "لأ" },
        { label: "المديونية اللي اتضافت", value: formatEgp(input.addedDebtPiasters) },
        { label: "العميل اتحظر تلقائي؟", value: input.customerAutoBanned ? "أيوه (عدى الحد المسموح)" : "لأ" },
      ];
      if (input.note) rows.push({ label: "ملاحظة المندوب", value: input.note });
      return {
        priority: input.customerAutoBanned ? "urgent" : "high",
        subject: `${input.customerAutoBanned ? "[حظر تلقائي] " : ""}فشل توصيل الطلب ${input.orderNumber} - ${BRAND_NAME_AR}`,
        heading: input.customerAutoBanned
          ? "فشل توصيل الطلب واتحظر العميل تلقائي"
          : "فشل توصيل طلب",
        description: `معرفناش نسلم الطلب ${input.orderNumber} (${reasonLabel}) وبدأنا نرجّعه للمحلات.`,
        rows,
      };
    }

    case ADMIN_ALERT_EMAIL_EVENTS.GEOFENCE_SOFT_WARNING: {
      const arrivalLabel = input.arrivalType === "return" ? "إرجاع للمحل" : "استلام من المحل";
      return {
        priority: "warning",
        subject: `تنبيه نطاق جغرافي (${arrivalLabel}) - طلب ${input.orderNumber} - ${BRAND_NAME_AR}`,
        heading: "مندوب أكد وصوله من بره النطاق الجغرافي",
        description: `المندوب أكد وصوله للمحطة ${input.stopCode} (${arrivalLabel}) وهو بعيد بـ ${input.distanceMeters} متر عن مكان المحل.`,
        rows: [
          { label: "رقم الطلب", value: input.orderNumber, ltr: true },
          { label: "كود المحطة", value: input.stopCode, ltr: true },
          { label: "نوع الوصول", value: arrivalLabel },
          { label: "المحل", value: input.storeName },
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
        ده تنبيه تلقائي من لوحة إدارة ${escapeHtml(BRAND_NAME_AR)} (${escapeHtml(BRAND_NAME)}).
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
    replyTo?: string;
    subject: string;
    text: string;
    html: string;
  }) => Promise<unknown>;
  now?: () => Date;
}

/**
 * Best-effort email alert sender for admin operations on the `info` channel (`SUPPORT_EMAIL`).
 * Reads recipients and enabled events strictly from `platform_settings` (no `.env` fallback).
 * Never throws so missing email settings or transient failures do not affect business flows.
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

    const configured = deps?.isConfigured ? deps.isConfigured() : isEmailSenderConfigured("info");
    if (!configured) {
      logger.warn(
        {
          event: input.event,
          recipientsCount: settings.adminAlertEmails.length,
          provider: env.EMAIL_PROVIDER,
          brand: BRAND_NAME,
        },
        "[Admin Alert Email Adapter] Email provider is not configured; alert email skipped",
      );
      return false;
    }

    const { subject, text, html } = buildAdminAlertEmailContent(
      input,
      deps?.now ? deps.now() : new Date(),
    );
    const mail = {
      from: resolveFromAddress("info"),
      to: settings.adminAlertEmails,
      replyTo: env.SUPPORT_EMAIL || undefined,
      subject,
      text,
      html,
    };

    if (deps?.sendMail) {
      await deps.sendMail(mail);
    } else {
      await dispatchEmail(mail);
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
