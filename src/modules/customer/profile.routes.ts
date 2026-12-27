import { Router } from "express";
import { z } from "zod";
import { USER_ROLES } from "../../config/constants.ts";
import { requireAuth, requireRoles } from "../../middlewares/auth.middleware.ts";
import {
  authAttemptLimiter,
  otpSendLimiter,
} from "../../middlewares/rate-limit.middleware.ts";
import { imageUpload } from "../../middlewares/upload.middleware.ts";
import { validate } from "../../middlewares/validate.middleware.ts";
import { deleteUploadedFile, saveCompressedImage } from "../../services/image.service.ts";
import { badRequest } from "../../utils/errors.ts";
import {
  closeAccountBody,
  customerPasswordBody,
  customerProfilePatchBody,
  emailChangeRequestBody,
  emailChangeVerifyBody,
} from "./customer.schema.ts";
import {
  changeCustomerPassword,
  closeCustomerAccount,
  confirmEmailChange,
  getCustomerProfile,
  requestEmailChange,
  updateCustomerProfile,
} from "./profile.service.ts";

export const customerProfileRouter = Router();

customerProfileRouter.use(requireAuth, requireRoles(USER_ROLES.CUSTOMER));

customerProfileRouter.get("/me", async (req, res) => {
  res.json({ customer: await getCustomerProfile(req.user!.id) });
});

customerProfileRouter.patch(
  "/me",
  imageUpload.single("avatar"),
  (req, _res, next) => {
    req.body = req.body ?? {};
    next();
  },
  validate({ body: customerProfilePatchBody }),
  async (req, res) => {
    const body = req.body as z.infer<typeof customerProfilePatchBody>;
    if (body.name === undefined && body.phone === undefined && !req.file) {
      throw badRequest("لا توجد بيانات لتحديثها", "NOTHING_TO_UPDATE");
    }

    let avatarUrl: string | undefined;
    if (req.file) {
      avatarUrl = await saveCompressedImage(req.file.buffer, "avatars");
    }

    try {
      const customer = await updateCustomerProfile(req.user!.id, {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.phone !== undefined ? { phone: body.phone } : {}),
        ...(avatarUrl !== undefined ? { avatarUrl } : {}),
      });
      res.json({ customer });
    } catch (err) {
      if (avatarUrl) {
        await deleteUploadedFile(avatarUrl).catch(() => {});
      }
      throw err;
    }
  },
);

/**
 * An email change is two calls: the code goes to the new address, and the email only moves when
 * that code comes back. Sending is behind the same limiter as the login OTP.
 */
customerProfileRouter.post(
  "/me/email/request",
  otpSendLimiter,
  validate({ body: emailChangeRequestBody }),
  async (req, res) => {
    const { email } = req.body as z.infer<typeof emailChangeRequestBody>;
    await requestEmailChange(req.user!.id, email);
    res.status(200).json({ message: "تم إرسال رمز التحقق إلى البريد الإلكتروني الجديد", expiresInSeconds: 300 });
  },
);

customerProfileRouter.post(
  "/me/email/verify",
  authAttemptLimiter,
  validate({ body: emailChangeVerifyBody }),
  async (req, res) => {
    const { email, code } = req.body as z.infer<typeof emailChangeVerifyBody>;
    const customer = await confirmEmailChange(req.user!.id, email, code);
    res.status(200).json({ customer });
  },
);

/**
 * Change password (requires currentPassword when hasPassword is true) or set an initial password
 * for OAuth accounts (Google/Apple). The customer's single active session remains valid.
 */
customerProfileRouter.patch(
  "/me/password",
  authAttemptLimiter,
  validate({ body: customerPasswordBody }),
  async (req, res) => {
    const body = req.body as z.infer<typeof customerPasswordBody>;
    await changeCustomerPassword(req.user!.id, body);
    res.status(200).json({
      message: "تم تحديث كلمة المرور بنجاح",
      requiresRelogin: false,
      hasPassword: true,
    });
  },
);

customerProfileRouter.delete(
  "/me",
  authAttemptLimiter,
  (req, _res, next) => {
    req.body = req.body ?? {};
    next();
  },
  validate({ body: closeAccountBody }),
  async (req, res) => {
    const { password } = req.body as z.infer<typeof closeAccountBody>;
    await closeCustomerAccount(req.user!.id, password);
    res.status(200).json({
      message: "تم إغلاق الحساب بنجاح. يتم الاحتفاظ بسجل الطلبات لأغراض التوثيق والمحاسبة.",
    });
  },
);
