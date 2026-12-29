import { rateLimit } from "express-rate-limit";
import { MESSAGES } from "../locales/ar.ts";

function createRateLimiter(windowMs: number, prodLimit: number, message: string) {
  return rateLimit({
    windowMs,
    limit: prodLimit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      error: {
        code: "RATE_LIMIT_EXCEEDED",
        message,
      },
    },
  });
}

export const otpSendLimiter = createRateLimiter(
  5 * 60 * 1000,
  10,
  MESSAGES.rateLimit.otpSend,
);

export const authAttemptLimiter = createRateLimiter(
  15 * 60 * 1000,
  30,
  MESSAGES.rateLimit.authAttempt,
);

export const stopOtpVerifyLimiter = createRateLimiter(
  10 * 60 * 1000,
  20,
  MESSAGES.rateLimit.stopOtpVerify,
);

export const geoCheckLimiter = createRateLimiter(
  60 * 1000,
  120,
  MESSAGES.rateLimit.geoCheck,
);

export const geoReverseLimiter = createRateLimiter(
  60 * 1000,
  60,
  MESSAGES.rateLimit.geoReverse,
);
