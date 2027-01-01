import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  ADMIN_ALERT_EMAIL_EVENTS,
  DEFAULT_ADMIN_ALERT_EMAIL_EVENTS,
  DELIVERY_FAILURE_REASONS,
  ORDER_ISSUE_TYPES,
  USER_ROLES,
} from "../src/config/constants.ts";
import { buildOpenApiSpec } from "../src/docs/openapi.ts";
import { buildPostmanCollection } from "../src/docs/postman.ts";
import { stripAdminOnlySettings } from "../src/modules/admin/admin-config.routes.ts";
import { settingsPatchBody } from "../src/modules/admin/admin.schema.ts";
import {
  buildAdminAlertEmailContent,
  sendAdminAlertEmail,
  SMTP_TIMEOUTS_MS,
  type AdminAlertEmailInput,
} from "../src/services/email.service.ts";

const ALL_SAMPLE_ALERTS: AdminAlertEmailInput[] = [
  {
    event: ADMIN_ALERT_EMAIL_EVENTS.STORE_NO_RESPONSE,
    parentOrderId: 42,
    orderNumber: "OI-482910",
    stopId: 88,
    stopCode: "OI-482910-1",
    storeId: 1,
    storeName: "سوبر ماركت البركة",
    storePhone: "01055551111",
    minutesWaited: 6,
    replacementAttempt: 0,
    slaDeadlineAt: new Date("2026-12-30T12:05:00.000Z"),
  },
  {
    event: ADMIN_ALERT_EMAIL_EVENTS.ORDER_CANCELLED_NO_REPLACEMENT,
    parentOrderId: 42,
    orderNumber: "OI-482910",
    oldStoreName: "سوبر ماركت البركة",
    cancelReason: "لم يتمكن أي متجر من توفير أصناف الطلب",
  },
  {
    event: ADMIN_ALERT_EMAIL_EVENTS.STORE_JOIN_REQUEST,
    requestId: 7,
    storeName: "بقالة النور",
    ownerPhone: "01012345678",
    categoryId: 1,
    phone: "01099998888",
    email: "owner@example.com",
    ownerName: "أحمد علي",
    addressText: "نبروه - شارع الثورة",
  },
  {
    event: ADMIN_ALERT_EMAIL_EVENTS.COMMISSION_CLAIM_SUBMITTED,
    claimId: 14,
    shippingCompanyId: 5,
    companyName: "شركة النور للتوصيل",
    companyPhone: "01012345678",
    amountPiasters: 12550,
    entryCount: 8,
    referenceNote: "تحويل فودافون كاش 123456",
  },
  {
    event: ADMIN_ALERT_EMAIL_EVENTS.ORDER_ISSUE_CREATED,
    issueId: 4,
    parentOrderId: 42,
    orderNumber: "OI-482910",
    orderStopId: 88,
    issueType: ORDER_ISSUE_TYPES.MISSING_ITEM,
    description: "اللبن غير موجود",
    customerId: 9,
    customerName: "محمد حسن",
    customerPhone: "01112345678",
    hasPhoto: true,
  },
  {
    event: ADMIN_ALERT_EMAIL_EVENTS.STORE_RELIABILITY_FLAGGED,
    storeId: 3,
    storeName: "محل السلام",
    receivedStops: 10,
    lostStops: 4,
    lostRatioPercent: 40,
    windowDays: 7,
  },
  {
    event: ADMIN_ALERT_EMAIL_EVENTS.MASTER_PRODUCT_DRAFT,
    masterProductId: 99,
    name: "شاي العروسة 250 جم",
    barcode: "6221000000099",
    storeId: 1,
    storeName: "سوبر ماركت البركة",
  },
  {
    event: ADMIN_ALERT_EMAIL_EVENTS.DELIVERY_FAILED,
    parentOrderId: 42,
    orderNumber: "OI-482910",
    driverId: 17,
    reason: DELIVERY_FAILURE_REASONS.CUSTOMER_REFUSED,
    note: "رفض الاستلام عند الباب",
    deliveryFeePaidByCustomer: false,
    customerAutoBanned: true,
    addedDebtPiasters: 1500,
    returningStopsCount: 1,
  },
  {
    event: ADMIN_ALERT_EMAIL_EVENTS.GEOFENCE_SOFT_WARNING,
    parentOrderId: 42,
    orderNumber: "OI-482910",
    stopId: 88,
    stopCode: "OI-482910-1",
    storeName: "سوبر ماركت البركة",
    driverId: 17,
    distanceMeters: 450,
    arrivalType: "pickup",
  },
];

describe("admin email alerts", () => {
  it("normalizes, deduplicates, and caps adminAlertEmails at 20 addresses", () => {
    const parsed = settingsPatchBody.parse({
      adminAlertEmails: [
        "  OPS@OtlobIn.EG ",
        "ops@otlobin.eg",
        "Alerts@OtlobIn.EG",
      ],
    });
    assert.deepEqual(parsed.adminAlertEmails, ["ops@otlobin.eg", "alerts@otlobin.eg"]);

    const twenty = Array.from({ length: 20 }, (_, idx) => `admin${idx}@otlobin.eg`);
    assert.equal(settingsPatchBody.safeParse({ adminAlertEmails: twenty }).success, true);

    const twentyOne = [...twenty, "extra@otlobin.eg"];
    assert.equal(settingsPatchBody.safeParse({ adminAlertEmails: twentyOne }).success, false);
    assert.equal(settingsPatchBody.safeParse({ adminAlertEmails: ["not-an-email"] }).success, false);
  });

  it("validates and deduplicates adminAlertEmailEvents", () => {
    const parsed = settingsPatchBody.parse({
      adminAlertEmailEvents: [
        ADMIN_ALERT_EMAIL_EVENTS.STORE_NO_RESPONSE,
        ADMIN_ALERT_EMAIL_EVENTS.STORE_NO_RESPONSE,
        ADMIN_ALERT_EMAIL_EVENTS.DELIVERY_FAILED,
      ],
    });
    assert.deepEqual(parsed.adminAlertEmailEvents, [
      ADMIN_ALERT_EMAIL_EVENTS.STORE_NO_RESPONSE,
      ADMIN_ALERT_EMAIL_EVENTS.DELIVERY_FAILED,
    ]);

    assert.equal(
      settingsPatchBody.safeParse({ adminAlertEmailEvents: ["unknown_event"] }).success,
      false,
    );
  });

  it("builds Arabic RTL HTML email content for all 9 events and escapes dynamic HTML", () => {
    const fixedNow = new Date("2026-12-30T14:00:00.000Z");
    const seenEvents = new Set<string>();

    for (const sample of ALL_SAMPLE_ALERTS) {
      seenEvents.add(sample.event);
      const { subject, text, html } = buildAdminAlertEmailContent(sample, fixedNow);
      assert.ok(subject.length > 0, `Empty subject for ${sample.event}`);
      assert.ok(text.length > 0, `Empty text for ${sample.event}`);
      assert.ok(html.includes('lang="ar" dir="rtl"'), `Missing RTL wrapper for ${sample.event}`);
      assert.ok(html.includes("القاهرة"), `Missing Cairo timestamp label for ${sample.event}`);
    }

    assert.equal(seenEvents.size, Object.values(ADMIN_ALERT_EMAIL_EVENTS).length);

    const returnGeofence = buildAdminAlertEmailContent(
      {
        event: ADMIN_ALERT_EMAIL_EVENTS.GEOFENCE_SOFT_WARNING,
        parentOrderId: 42,
        orderNumber: "OI-482910",
        stopId: 88,
        stopCode: "OI-482910-1",
        storeName: "متجر",
        driverId: 17,
        distanceMeters: 520,
        arrivalType: "return",
      },
      fixedNow,
    );
    assert.ok(returnGeofence.subject.includes("إرجاع للمتجر"));
    assert.ok(returnGeofence.html.includes("إرجاع للمتجر"));

    const autoBanContent = buildAdminAlertEmailContent(ALL_SAMPLE_ALERTS[7], fixedNow);
    assert.ok(autoBanContent.subject.includes("حظر تلقائي"));
    assert.ok(autoBanContent.html.includes("15.00 ج.م"));

    const xssPayload = `<script>alert("x")</script> & 'test'`;
    const escapedContent = buildAdminAlertEmailContent(
      {
        event: ADMIN_ALERT_EMAIL_EVENTS.ORDER_ISSUE_CREATED,
        issueId: 99,
        parentOrderId: 42,
        orderNumber: "OI-482910",
        orderStopId: null,
        issueType: ORDER_ISSUE_TYPES.DAMAGED,
        description: xssPayload,
        customerId: 9,
        customerName: `<b>${xssPayload}</b>`,
        customerPhone: "01112345678",
        hasPhoto: false,
      },
      fixedNow,
    );
    assert.equal(escapedContent.html.includes("<script>"), false);
    assert.equal(escapedContent.html.includes("<b>"), false);
    assert.ok(escapedContent.html.includes("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;"));
    assert.ok(escapedContent.html.includes("&amp; &#39;test&#39;"));
  });

  it("handles sendAdminAlertEmail best-effort behavior with injected deps", async () => {
    const sample = ALL_SAMPLE_ALERTS[0];
    let sendCalls = 0;

    const emptyRecipients = await sendAdminAlertEmail(sample, {
      getSettings: async () => ({
        adminAlertEmails: [],
        adminAlertEmailEvents: [...DEFAULT_ADMIN_ALERT_EMAIL_EVENTS],
      }),
      isConfigured: () => true,
      sendMail: async () => {
        sendCalls += 1;
      },
    });
    assert.equal(emptyRecipients, false);
    assert.equal(sendCalls, 0);

    const disabledEvent = await sendAdminAlertEmail(sample, {
      getSettings: async () => ({
        adminAlertEmails: ["ops@otlobin.eg"],
        adminAlertEmailEvents: [ADMIN_ALERT_EMAIL_EVENTS.STORE_JOIN_REQUEST],
      }),
      isConfigured: () => true,
      sendMail: async () => {
        sendCalls += 1;
      },
    });
    assert.equal(disabledEvent, false);
    assert.equal(sendCalls, 0);

    const unconfigured = await sendAdminAlertEmail(sample, {
      getSettings: async () => ({
        adminAlertEmails: ["ops@otlobin.eg"],
        adminAlertEmailEvents: [...DEFAULT_ADMIN_ALERT_EMAIL_EVENTS],
      }),
      isConfigured: () => false,
      sendMail: async () => {
        sendCalls += 1;
      },
    });
    assert.equal(unconfigured, false);
    assert.equal(sendCalls, 0);

    let capturedTo: string[] = [];
    const sent = await sendAdminAlertEmail(sample, {
      getSettings: async () => ({
        adminAlertEmails: ["ops@otlobin.eg", "admin@otlobin.eg"],
        adminAlertEmailEvents: [...DEFAULT_ADMIN_ALERT_EMAIL_EVENTS],
      }),
      isConfigured: () => true,
      sendMail: async (mail) => {
        sendCalls += 1;
        capturedTo = mail.to;
      },
    });
    assert.equal(sent, true);
    assert.equal(sendCalls, 1);
    assert.deepEqual(capturedTo, ["ops@otlobin.eg", "admin@otlobin.eg"]);

    const sendFailed = await sendAdminAlertEmail(sample, {
      getSettings: async () => ({
        adminAlertEmails: ["ops@otlobin.eg"],
        adminAlertEmailEvents: [...DEFAULT_ADMIN_ALERT_EMAIL_EVENTS],
      }),
      isConfigured: () => true,
      sendMail: async () => {
        throw new Error("SMTP timeout");
      },
    });
    assert.equal(sendFailed, false);

    const settingsFailed = await sendAdminAlertEmail(sample, {
      getSettings: async () => {
        throw new Error("DB error");
      },
      isConfigured: () => true,
      sendMail: async () => {
        sendCalls += 1;
      },
    });
    assert.equal(settingsFailed, false);
    assert.equal(sendCalls, 1);
  });

  it("strips admin-only settings fields for non-admin roles", () => {
    const fullSettings = {
      id: 1,
      minOrderEnabled: true,
      fallbackCommissionBps: 1000,
      adminAlertEmails: ["ops@otlobin.eg"],
      adminAlertEmailEvents: [...DEFAULT_ADMIN_ALERT_EMAIL_EVENTS],
    };

    const forAdmin = stripAdminOnlySettings(fullSettings, USER_ROLES.ADMIN);
    assert.equal("fallbackCommissionBps" in forAdmin, true);
    assert.equal("adminAlertEmails" in forAdmin, true);
    assert.equal("adminAlertEmailEvents" in forAdmin, true);

    for (const role of [USER_ROLES.SHIPPING_COMPANY, undefined]) {
      const stripped = stripAdminOnlySettings(fullSettings, role);
      assert.equal("fallbackCommissionBps" in stripped, false);
      assert.equal("adminAlertEmails" in stripped, false);
      assert.equal("adminAlertEmailEvents" in stripped, false);
      assert.equal(stripped.minOrderEnabled, true);
    }
  });

  it("preserves OpenAPI route count and documents alert fields in admin Postman collection", () => {
    const spec = buildOpenApiSpec();
    const methods = ["get", "post", "put", "patch", "delete"] as const;
    let routeCount = 0;
    for (const item of Object.values(spec.paths ?? {})) {
      if (!item) continue;
      for (const method of methods) {
        if ((item as Record<string, unknown>)[method]) {
          routeCount += 1;
        }
      }
    }
    assert.equal(routeCount, 166);

    const adminCollection = buildPostmanCollection("admin");
    assert.ok(adminCollection.info.description.includes("adminAlertEmails"));
    assert.ok(adminCollection.info.description.includes("adminAlertEmailEvents"));

    const shippingCollection = buildPostmanCollection("shipping-company");
    assert.ok(shippingCollection.item.length > 0);
  });

  it("sets bounded SMTP timeouts and avoids circular import with notification.service.ts", () => {
    assert.ok(SMTP_TIMEOUTS_MS.connectionTimeout > 0 && SMTP_TIMEOUTS_MS.connectionTimeout <= 10_000);
    assert.ok(SMTP_TIMEOUTS_MS.greetingTimeout > 0 && SMTP_TIMEOUTS_MS.greetingTimeout <= 10_000);
    assert.ok(SMTP_TIMEOUTS_MS.socketTimeout > 0 && SMTP_TIMEOUTS_MS.socketTimeout <= 15_000);
    assert.ok(SMTP_TIMEOUTS_MS.dnsTimeout > 0 && SMTP_TIMEOUTS_MS.dnsTimeout <= 10_000);

    const emailServiceSource = fs.readFileSync(
      path.resolve(process.cwd(), "src/services/email.service.ts"),
      "utf8",
    );
    assert.equal(emailServiceSource.includes("notification.service"), false);
  });
});
