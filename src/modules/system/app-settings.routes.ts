import { Router } from "express";
import { z } from "zod";
import { BRAND_NAME, BRAND_NAME_AR } from "../../config/constants.ts";
import { env } from "../../config/env.ts";
import { appSettingsSchema } from "../../docs/responses/system-geo.responses.ts";
import { validate } from "../../middlewares/validate.middleware.ts";
import { getPlatformSettingsRow } from "../../services/cart-pricing.service.ts";
import { computeHeaderDeliveryTime } from "../../services/routing.service.ts";
import { sendTypedJson } from "../../utils/typed-response.ts";
import { optionalCoordsQuery } from "../../utils/validation.ts";

export const appSettingsRouter = Router();

/**
 * Public app settings shared across all apps and roles before sign-in: brand names, support
 * contacts, terms link, minimum order, and delivery time settings. Written field by field on
 * purpose so internal platform configuration (commission, admin alert emails, operational
 * thresholds) is never exposed publicly.
 */
appSettingsRouter.get(
  "/app-settings",
  validate({ query: optionalCoordsQuery }),
  async (req, res) => {
    const query = req.validatedQuery as z.infer<typeof optionalCoordsQuery>;
    const settings = await getPlatformSettingsRow();
    const coords =
      query.lat !== undefined && query.lng !== undefined ? { lat: query.lat, lng: query.lng } : null;
    const deliveryTime = await computeHeaderDeliveryTime(coords, settings);

    sendTypedJson(res, appSettingsSchema, {
      brandName: BRAND_NAME,
      brandNameAr: BRAND_NAME_AR,
      supportPhone: settings.supportPhone,
      supportWhatsapp: settings.supportWhatsapp,
      supportEmail: settings.supportEmail ?? (env.SUPPORT_EMAIL || null),
      termsUrl: settings.termsUrl,
      minOrderEnabled: settings.minOrderEnabled,
      minOrderAmountPiasters: settings.minOrderAmountPiasters,
      baseDeliveryMinutes: settings.baseDeliveryMinutes,
      extraStopDeliveryMinutes: settings.extraStopDeliveryMinutes,
      deliveryTimeBufferMinutes: settings.deliveryTimeBufferMinutes,
      deliveryTime,
    });
  },
);
