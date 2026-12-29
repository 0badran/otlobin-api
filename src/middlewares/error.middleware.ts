import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { logger } from "../services/notification.service.ts";
import { MESSAGES } from "../locales/ar.ts";
import { AppError } from "../utils/errors.ts";

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    error: {
      code: "ROUTE_NOT_FOUND",
      message: MESSAGES.common.routeNotFound,
    },
  });
}

function extractPgErrorCode(err: unknown): string | undefined {
  if (!err || typeof err !== "object") {
    return undefined;
  }
  const record = err as { code?: unknown; cause?: { code?: unknown } };
  if (typeof record.code === "string") {
    return record.code;
  }
  if (typeof record.cause?.code === "string") {
    return record.cause.code;
  }
  return undefined;
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
      },
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    res.status(400).json({
      error: {
        code: "UPLOAD_ERROR",
        message: err.code === "LIMIT_FILE_SIZE" ? MESSAGES.media.fileSizeExceeded : MESSAGES.media.uploadFailed,
      },
    });
    return;
  }

  const pgCode = extractPgErrorCode(err);
  if (pgCode === "23P01") {
    res.status(409).json({
      error: {
        code: "SETTLEMENT_PERIOD_OVERLAP",
        message: MESSAGES.commissionClaims.settlementOverlap,
      },
    });
    return;
  }
  if (pgCode === "23505") {
    res.status(409).json({
      error: {
        code: "DUPLICATE_RESOURCE",
        message: MESSAGES.common.duplicateRecord,
      },
    });
    return;
  }
  if (pgCode === "23514") {
    res.status(400).json({
      error: {
        code: "CONSTRAINT_VIOLATION",
        message: MESSAGES.common.invalidInput,
      },
    });
    return;
  }

  logger.error({ err }, "Unhandled server error");
  res.status(500).json({
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: MESSAGES.common.unexpectedError,
    },
  });
}
