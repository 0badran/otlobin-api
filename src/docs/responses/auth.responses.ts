import { z } from "zod";
import { messageResponseSchema, userRoleSchema } from "./shared.responses.ts";
import type { EndpointResponsesMap } from "./types.ts";

const sendOtpResponseSchema = z
  .object({
    message: z.string(),
    expiresInSeconds: z.number().int(),
  })
  .strict();

const tokenPairSchema = z
  .object({
    accessToken: z.string(),
    refreshToken: z.string(),
  })
  .strict();

const customerUserSummarySchema = z
  .object({
    id: z.number().int(),
    email: z.string().nullable(),
    phone: z.string().nullable(),
    name: z.string(),
    avatarUrl: z.string().nullable(),
    role: userRoleSchema,
    hasPassword: z.boolean(),
    unpaidDebtPiasters: z.number().int(),
  })
  .strict();

const customerAuthResponseSchema = tokenPairSchema
  .extend({
    isNewUser: z.boolean(),
    user: customerUserSummarySchema,
  })
  .strict();

const verifyOtpNewEmailResponseSchema = z
  .object({
    emailVerified: z.literal(true),
    isNewUser: z.literal(true),
    email: z.string(),
    registrationToken: z.string(),
    expiresInSeconds: z.number().int(),
  })
  .strict();

const staffLoginResponseSchema = tokenPairSchema
  .extend({
    user: z
      .object({
        id: z.number().int(),
        phone: z.string().nullable(),
        name: z.string(),
        role: userRoleSchema,
        hasDefaultPassword: z.boolean(),
        hasAddress: z.boolean().nullable(),
      })
      .strict(),
  })
  .strict();

const CUSTOMER_USER_EXAMPLE = {
  id: 9,
  email: "customer@example.com",
  phone: "01012345678",
  name: "محمد علي",
  avatarUrl: null,
  role: "customer",
  hasPassword: true,
  unpaidDebtPiasters: 0,
};

export const authResponses: EndpointResponsesMap = {
  "POST /api/v1/auth/customer/send-otp": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: sendOtpResponseSchema,
      body: {
        message: "تم إرسال رمز التحقق بنجاح",
        expiresInSeconds: 300,
      },
    },
  ],
  "POST /api/v1/auth/customer/verify-otp": [
    {
      name: "200 OK (Existing Customer)",
      status: 200,
      statusText: "OK",
      schema: customerAuthResponseSchema,
      description: "Returned when the verified email already belongs to a customer account.",
      body: {
        accessToken: "<access_token_jwt>",
        refreshToken: "<refresh_token_jwt>",
        isNewUser: false,
        user: CUSTOMER_USER_EXAMPLE,
      },
    },
    {
      name: "200 OK (New Email — Registration Token)",
      status: 200,
      statusText: "OK",
      schema: verifyOtpNewEmailResponseSchema,
      description: "Returned for a new email; pass registrationToken to POST /api/v1/auth/customer/register.",
      body: {
        emailVerified: true,
        isNewUser: true,
        email: "newuser@example.com",
        registrationToken: "<registration_token_jwt>",
        expiresInSeconds: 900,
      },
    },
  ],
  "POST /api/v1/auth/customer/register": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: customerAuthResponseSchema,
      body: {
        accessToken: "<access_token_jwt>",
        refreshToken: "<refresh_token_jwt>",
        isNewUser: true,
        user: {
          ...CUSTOMER_USER_EXAMPLE,
          id: 10,
          email: "newuser@example.com",
          phone: null,
          name: "عميل جديد",
        },
      },
    },
  ],
  "POST /api/v1/auth/customer/login": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: customerAuthResponseSchema,
      body: {
        accessToken: "<access_token_jwt>",
        refreshToken: "<refresh_token_jwt>",
        isNewUser: false,
        user: CUSTOMER_USER_EXAMPLE,
      },
    },
  ],
  "POST /api/v1/auth/customer/google": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: customerAuthResponseSchema,
      body: {
        accessToken: "<access_token_jwt>",
        refreshToken: "<refresh_token_jwt>",
        isNewUser: false,
        user: {
          ...CUSTOMER_USER_EXAMPLE,
          avatarUrl: "https://example.com/avatar.png",
          hasPassword: false,
        },
      },
    },
  ],
  "POST /api/v1/auth/customer/apple": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: customerAuthResponseSchema,
      body: {
        accessToken: "<access_token_jwt>",
        refreshToken: "<refresh_token_jwt>",
        isNewUser: true,
        user: {
          ...CUSTOMER_USER_EXAMPLE,
          phone: null,
          hasPassword: false,
        },
      },
    },
  ],
  "POST /api/v1/auth/staff/login": [
    {
      name: "200 OK (Shipping Company)",
      status: 200,
      statusText: "OK",
      schema: staffLoginResponseSchema,
      description: "For shipping_company accounts, hasAddress is boolean; for store_user, driver, and admin it is null.",
      body: {
        accessToken: "<access_token_jwt>",
        refreshToken: "<refresh_token_jwt>",
        user: {
          id: 5,
          phone: "01012345678",
          name: "أحمد محمود",
          role: "shipping_company",
          hasDefaultPassword: false,
          hasAddress: true,
        },
      },
    },
    {
      name: "200 OK (Store / Driver / Admin)",
      status: 200,
      statusText: "OK",
      schema: staffLoginResponseSchema,
      body: {
        accessToken: "<access_token_jwt>",
        refreshToken: "<refresh_token_jwt>",
        user: {
          id: 2,
          phone: "01055551111",
          name: "سوبر ماركت البركة",
          role: "store_user",
          hasDefaultPassword: false,
          hasAddress: null,
        },
      },
    },
  ],
  "POST /api/v1/auth/refresh": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: tokenPairSchema,
      body: {
        accessToken: "<new_access_token_jwt>",
        refreshToken: "<new_refresh_token_jwt>",
      },
    },
  ],
  "POST /api/v1/auth/logout": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: messageResponseSchema,
      body: {
        message: "تم تسجيل الخروج من الجلسة الحالية",
      },
    },
  ],
  "POST /api/v1/auth/logout-all": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: messageResponseSchema,
      body: {
        message: "تم تسجيل الخروج من جميع الأجهزة الأخرى",
      },
    },
  ],
  "POST /api/v1/auth/device-tokens": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: messageResponseSchema,
      body: {
        message: "تم تسجيل رمز الجهاز بنجاح",
      },
    },
  ],
  "DELETE /api/v1/auth/device-tokens": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: messageResponseSchema,
      body: {
        message: "تم إلغاء تفعيل رمز الجهاز",
      },
    },
  ],
};
