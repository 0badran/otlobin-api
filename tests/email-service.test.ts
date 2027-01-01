import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BRAND_NAME } from "../src/config/constants.ts";
import {
  dispatchEmail,
  isEmailSenderConfigured,
  resolveFromAddress,
  resolveSmtpSecure,
  sendViaResendApi,
  type EmailMessage,
  type EmailProviderConfig,
} from "../src/services/email.service.ts";

function makeConfig(overrides: Partial<EmailProviderConfig> = {}): EmailProviderConfig {
  return {
    EMAIL_PROVIDER: "resend",
    RESEND_API_KEY: "re_test_dummy_key",
    OTP_FROM_EMAIL: "EngZz <otp@engzz.site>",
    SUPPORT_EMAIL: "info@engzz.site",
    SMTP_HOST: "smtp.resend.com",
    SMTP_PORT: 465,
    SMTP_SECURE: undefined,
    SMTP_USER: "resend",
    SMTP_PASSWORD: "re_test_dummy_password",
    ...overrides,
  };
}

const SAMPLE_MAIL: EmailMessage = {
  from: "EngZz <otp@engzz.site>",
  to: "customer@example.com",
  replyTo: "info@engzz.site",
  subject: "رمز تسجيل الدخول",
  text: "123456",
  html: "<p>123456</p>",
};

describe("email service configuration and providers", () => {
  it("resolves From headers separately for otp and info channels", () => {
    const config = makeConfig();
    assert.equal(resolveFromAddress("otp", config), "EngZz <otp@engzz.site>");
    assert.equal(resolveFromAddress("info", config), `${BRAND_NAME} <info@engzz.site>`);

    assert.equal(
      resolveFromAddress("info", makeConfig({ SUPPORT_EMAIL: "" })),
      "",
    );
    assert.equal(
      resolveFromAddress("info", makeConfig({ SUPPORT_EMAIL: "Support <help@engzz.site>" })),
      "Support <help@engzz.site>",
    );
    assert.equal(
      resolveFromAddress("otp", makeConfig({ OTP_FROM_EMAIL: "   " })),
      "",
    );
  });

  it("checks provider configuration per channel for resend and smtp", () => {
    assert.equal(isEmailSenderConfigured("otp", makeConfig()), true);
    assert.equal(isEmailSenderConfigured("info", makeConfig()), true);

    assert.equal(
      isEmailSenderConfigured("otp", makeConfig({ RESEND_API_KEY: "" })),
      false,
    );
    assert.equal(
      isEmailSenderConfigured("info", makeConfig({ RESEND_API_KEY: "" })),
      false,
    );
    assert.equal(
      isEmailSenderConfigured("otp", makeConfig({ OTP_FROM_EMAIL: "" })),
      false,
    );
    assert.equal(
      isEmailSenderConfigured("info", makeConfig({ OTP_FROM_EMAIL: "" })),
      true,
    );
    assert.equal(
      isEmailSenderConfigured("info", makeConfig({ SUPPORT_EMAIL: "" })),
      false,
    );

    const smtpConfig = makeConfig({ EMAIL_PROVIDER: "smtp", RESEND_API_KEY: "" });
    assert.equal(isEmailSenderConfigured("otp", smtpConfig), true);
    assert.equal(isEmailSenderConfigured("info", smtpConfig), true);
    assert.equal(
      isEmailSenderConfigured("otp", makeConfig({ EMAIL_PROVIDER: "smtp", SMTP_HOST: "" })),
      false,
    );
    assert.equal(
      isEmailSenderConfigured("info", makeConfig({ EMAIL_PROVIDER: "smtp", SMTP_HOST: "" })),
      false,
    );
  });

  it("resolves SMTP TLS automatically from port 465 unless explicitly overridden", () => {
    assert.equal(resolveSmtpSecure({ SMTP_PORT: 465, SMTP_SECURE: undefined }), true);
    assert.equal(resolveSmtpSecure({ SMTP_PORT: 587, SMTP_SECURE: undefined }), false);
    assert.equal(resolveSmtpSecure({ SMTP_PORT: 465, SMTP_SECURE: false }), false);
    assert.equal(resolveSmtpSecure({ SMTP_PORT: 587, SMTP_SECURE: true }), true);
  });

  it("sends payloads via Resend HTTPS API and omits secrets on error", async () => {
    let capturedUrl = "";
    let capturedInit: RequestInit | undefined;

    await sendViaResendApi(SAMPLE_MAIL, {
      apiKey: "re_secret_12345",
      fetchImpl: async (input, init) => {
        capturedUrl = String(input);
        capturedInit = init;
        return new Response(JSON.stringify({ id: "email_1" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      },
    });

    assert.equal(capturedUrl, "https://api.resend.com/emails");
    assert.equal(capturedInit?.method, "POST");
    const headers = capturedInit?.headers as Record<string, string>;
    assert.equal(headers.Authorization, "Bearer re_secret_12345");
    assert.equal(headers["Content-Type"], "application/json");

    const body = JSON.parse(String(capturedInit?.body)) as Record<string, unknown>;
    assert.deepEqual(body, {
      from: "EngZz <otp@engzz.site>",
      to: ["customer@example.com"],
      reply_to: "info@engzz.site",
      subject: "رمز تسجيل الدخول",
      text: "123456",
      html: "<p>123456</p>",
    });

    await sendViaResendApi(
      { ...SAMPLE_MAIL, to: ["a@example.com", "b@example.com"], replyTo: undefined },
      {
        apiKey: "re_secret_12345",
        fetchImpl: async (_input, init) => {
          const payload = JSON.parse(String(init?.body)) as Record<string, unknown>;
          assert.deepEqual(payload.to, ["a@example.com", "b@example.com"]);
          assert.equal("reply_to" in payload, false);
          return new Response(JSON.stringify({ id: "email_2" }), { status: 200 });
        },
      },
    );

    await assert.rejects(
      () =>
        sendViaResendApi(SAMPLE_MAIL, {
          apiKey: "re_secret_12345",
          fetchImpl: async () =>
            new Response(
              JSON.stringify({ message: "Invalid key re_secret_12345" }),
              { status: 401, headers: { "Content-Type": "application/json" } },
            ),
        }),
      (err: unknown) => {
        assert.ok(err instanceof Error);
        assert.ok(err.message.includes("401"));
        assert.equal(err.message.includes("re_secret_12345"), false);
        assert.ok(err.message.includes("[REDACTED]"));
        return true;
      },
    );
  });

  it("routes dispatchEmail to resend or smtp based on provider", async () => {
    let resendCalls = 0;
    let smtpCalls = 0;

    await dispatchEmail(SAMPLE_MAIL, {
      provider: "resend",
      sendResend: async () => {
        resendCalls += 1;
      },
      sendSmtp: async () => {
        smtpCalls += 1;
      },
    });
    assert.equal(resendCalls, 1);
    assert.equal(smtpCalls, 0);

    await dispatchEmail(SAMPLE_MAIL, {
      provider: "smtp",
      sendResend: async () => {
        resendCalls += 1;
      },
      sendSmtp: async () => {
        smtpCalls += 1;
      },
    });
    assert.equal(resendCalls, 1);
    assert.equal(smtpCalls, 1);
  });
});
