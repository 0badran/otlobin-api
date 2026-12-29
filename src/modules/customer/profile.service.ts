import bcrypt from "bcryptjs";
import { and, count, desc, eq, isNull } from "drizzle-orm";
import { USER_ROLES } from "../../config/constants.ts";
import { db } from "../../db/index.ts";
import { otpCodes, parentOrders, users } from "../../db/schema/index.ts";
import { disconnectUserSockets } from "../../realtime/socket.ts";
import { sendEmailOtp } from "../../services/email.service.ts";
import { deleteUploadedFile } from "../../services/image.service.ts";
import { generateNumericOtp, hashOtp, verifyOtpHash } from "../../services/otp.service.ts";
import { MESSAGES } from "../../locales/ar.ts";
import { badRequest, conflict, notFound } from "../../utils/errors.ts";
import { revokeActiveRefreshTokens } from "../auth/auth.service.ts";

/** The purpose an email-change code is stored under, so it can never be used as a login code. */
export const EMAIL_CHANGE_OTP_PURPOSE = "email_change";

function isUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") {
    return false;
  }
  const record = err as { code?: unknown; cause?: { code?: unknown } };
  return record.code === "23505" || record.cause?.code === "23505";
}

export interface CustomerProfile {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
  hasPassword: boolean;
  createdAt: Date;
  unpaidDebtPiasters: number;
  ordersCount: number;
}

export async function getCustomerProfile(customerId: number): Promise<CustomerProfile> {
  const [customer] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, customerId), eq(users.role, USER_ROLES.CUSTOMER)));
  if (!customer) {
    throw notFound(MESSAGES.common.accountNotFound);
  }

  const [orders] = await db
    .select({ total: count() })
    .from(parentOrders)
    .where(eq(parentOrders.customerId, customerId));

  return {
    id: customer.id,
    name: customer.name,
    email: customer.email,
    phone: customer.phone,
    avatarUrl: customer.avatarUrl,
    hasPassword: Boolean(customer.passwordHash),
    createdAt: customer.createdAt,
    unpaidDebtPiasters: customer.unpaidDebtPiasters,
    ordersCount: Number(orders?.total ?? 0),
  };
}

export interface UpdateCustomerProfileInput {
  name?: string;
  phone?: string | null;
  avatarUrl?: string | null;
}

export async function updateCustomerProfile(
  customerId: number,
  input: UpdateCustomerProfileInput,
): Promise<CustomerProfile> {
  const [customer] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, customerId), eq(users.role, USER_ROLES.CUSTOMER)));
  if (!customer) {
    throw notFound(MESSAGES.common.accountNotFound);
  }

  const updates: Partial<typeof users.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (input.name !== undefined) {
    updates.name = input.name;
  }
  if (input.phone !== undefined) {
    updates.phone = input.phone;
  }
  if (input.avatarUrl !== undefined) {
    updates.avatarUrl = input.avatarUrl;
  }

  try {
    await db.transaction(async (tx) => {
      if (input.phone !== undefined && input.phone !== null && input.phone !== customer.phone) {
        const [taken] = await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.phone, input.phone))
          .for("update");
        if (taken && taken.id !== customerId) {
          throw conflict(MESSAGES.common.phoneTakenByOther, "PHONE_TAKEN");
        }
      }

      await tx
        .update(users)
        .set(updates)
        .where(and(eq(users.id, customerId), eq(users.role, USER_ROLES.CUSTOMER)));
    });
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw conflict(MESSAGES.common.phoneTakenByOther, "PHONE_TAKEN");
    }
    throw err;
  }

  if (
    input.avatarUrl !== undefined &&
    customer.avatarUrl &&
    customer.avatarUrl !== input.avatarUrl
  ) {
    await deleteUploadedFile(customer.avatarUrl).catch(() => {});
  }

  return getCustomerProfile(customerId);
}

/**
 * Step one of an email change: a code goes to the new email and nothing else happens. The account
 * keeps its current email until that code comes back, so a typo in the new email changes nothing.
 */
export async function requestEmailChange(customerId: number, newEmail: string): Promise<void> {
  const [customer] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, customerId), eq(users.role, USER_ROLES.CUSTOMER)));
  if (!customer) {
    throw notFound(MESSAGES.common.accountNotFound);
  }
  if (customer.email === newEmail) {
    throw badRequest(MESSAGES.customer.emailUnchanged, "EMAIL_UNCHANGED");
  }

  const [taken] = await db.select({ id: users.id }).from(users).where(eq(users.email, newEmail));
  if (taken) {
    throw conflict(MESSAGES.customer.emailTakenByOther, "EMAIL_TAKEN");
  }

  const code = generateNumericOtp(6);
  await db.insert(otpCodes).values({
    email: newEmail,
    codeHash: hashOtp(code, newEmail),
    purpose: EMAIL_CHANGE_OTP_PURPOSE,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000),
  });
  await sendEmailOtp(newEmail, code, "email_change");
}

/**
 * Step two: the code proves ownership of the new email, and only then does the account move to it.
 */
export async function confirmEmailChange(
  customerId: number,
  newEmail: string,
  code: string,
): Promise<CustomerProfile> {
  const [customer] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, customerId), eq(users.role, USER_ROLES.CUSTOMER)));
  if (!customer) {
    throw notFound(MESSAGES.common.accountNotFound);
  }
  if (customer.email === newEmail) {
    throw badRequest(MESSAGES.customer.emailUnchanged, "EMAIL_UNCHANGED");
  }

  const [otp] = await db
    .select()
    .from(otpCodes)
    .where(
      and(
        eq(otpCodes.email, newEmail),
        eq(otpCodes.purpose, EMAIL_CHANGE_OTP_PURPOSE),
        isNull(otpCodes.consumedAt),
      ),
    )
    .orderBy(desc(otpCodes.createdAt))
    .limit(1);

  if (!otp) {
    throw badRequest(MESSAGES.common.noActiveOtp, "OTP_NOT_FOUND");
  }
  if (otp.expiresAt.getTime() <= Date.now()) {
    throw badRequest(MESSAGES.common.otpExpired, "OTP_EXPIRED");
  }
  if (otp.attempts >= 5) {
    throw badRequest(MESSAGES.common.otpLocked, "OTP_LOCKED");
  }
  if (!verifyOtpHash(code, newEmail, otp.codeHash)) {
    await db
      .update(otpCodes)
      .set({ attempts: otp.attempts + 1 })
      .where(eq(otpCodes.id, otp.id));
    throw badRequest(MESSAGES.common.invalidOtp, "INVALID_OTP");
  }

  await db.transaction(async (tx) => {
    const [taken] = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, newEmail))
      .for("update");
    if (taken && taken.id !== customerId) {
      throw conflict(MESSAGES.customer.emailTakenByOther, "EMAIL_TAKEN");
    }

    await tx
      .update(users)
      .set({ email: newEmail, updatedAt: new Date() })
      .where(eq(users.id, customerId));
    await tx.update(otpCodes).set({ consumedAt: new Date() }).where(eq(otpCodes.id, otp.id));
  });

  return getCustomerProfile(customerId);
}

/**
 * Changes the customer's password, or sets an initial password for OAuth accounts that do not have
 * one yet. Customers have a single active session (MULTI_DEVICE_ROLES excludes customer), so the
 * current session stays active after the update.
 */
export async function changeCustomerPassword(
  customerId: number,
  input: { currentPassword?: string; newPassword: string },
): Promise<void> {
  const [customer] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, customerId), eq(users.role, USER_ROLES.CUSTOMER)));
  if (!customer) {
    throw notFound(MESSAGES.common.accountNotFound);
  }

  if (customer.passwordHash) {
    if (!input.currentPassword) {
      throw badRequest(MESSAGES.customer.currentPasswordRequired, "CURRENT_PASSWORD_REQUIRED");
    }
    const matches = await bcrypt.compare(input.currentPassword, customer.passwordHash);
    if (!matches) {
      throw badRequest(MESSAGES.common.invalidCurrentPassword, "INVALID_PASSWORD");
    }
  }

  const passwordHash = await bcrypt.hash(input.newPassword, 10);
  await db
    .update(users)
    .set({ passwordHash, hasDefaultPassword: false, updatedAt: new Date() })
    .where(eq(users.id, customerId));
}

/**
 * Closing the account. Orders, the ledger, ratings and complaints all point at this row, so it is
 * never deleted: the account is deactivated, every session is revoked and the login path refuses it
 * from then on. A hard delete would have to move or null out every one of those references, and the
 * money rows are not the customer's to erase.
 */
export async function closeCustomerAccount(
  customerId: number,
  password?: string,
): Promise<void> {
  const [customer] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, customerId), eq(users.role, USER_ROLES.CUSTOMER)));
  if (!customer) {
    throw notFound(MESSAGES.common.accountNotFound);
  }
  if (!customer.isActive) {
    // Already closed: the sessions are dead either way, so this answers the same instead of failing.
    return;
  }

  if (customer.passwordHash) {
    if (!password) {
      throw badRequest(MESSAGES.customer.passwordRequiredForClose, "PASSWORD_REQUIRED");
    }
    const matches = await bcrypt.compare(password, customer.passwordHash);
    if (!matches) {
      throw badRequest(MESSAGES.common.invalidPassword, "INVALID_PASSWORD");
    }
  }

  const now = new Date();
  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({ isActive: false, tokenVersion: customer.tokenVersion + 1, updatedAt: now })
      .where(eq(users.id, customerId));
    await revokeActiveRefreshTokens(tx, customerId, now);
  });

  disconnectUserSockets(customerId);
}
