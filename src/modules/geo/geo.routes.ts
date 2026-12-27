import { Router } from "express";
import { z } from "zod";
import { db } from "../../db/index.ts";
import { geoCheckLimiter, geoReverseLimiter } from "../../middlewares/rate-limit.middleware.ts";
import { validate } from "../../middlewares/validate.middleware.ts";
import { getPlatformSettingsRow } from "../../services/cart-pricing.service.ts";
import {
  formatDeliveryAreaDisplayName,
  tryResolveDeliveryAreaByCoords,
  type AreaMatchType,
} from "../../services/delivery-area-resolver.service.ts";
import { reverseGeocode } from "../../services/geocoding.service.ts";
import { checkServiceCoverage } from "../../services/service-area.service.ts";
import { coordinatesQuery, reverseGeocodeQuery } from "./geo.schema.ts";

export interface GeoDeliveryAreaPreview {
  id: number;
  name: string;
  displayName: string;
  zoneId: number;
  zoneName: string;
  matchType: AreaMatchType;
  distanceMeters: number;
  baseDeliveryFeePiasters?: number;
  extraStoreFeePiasters?: number;
}

export interface GeoRoutesDeps {
  resolveDeliveryAreaPreview?: (
    lat: number,
    lng: number,
  ) => Promise<GeoDeliveryAreaPreview | null>;
}

async function defaultResolveDeliveryAreaPreview(
  lat: number,
  lng: number,
): Promise<GeoDeliveryAreaPreview | null> {
  const [resolved, settings] = await Promise.all([
    tryResolveDeliveryAreaByCoords(db, lat, lng),
    getPlatformSettingsRow(db),
  ]);
  if (!resolved) {
    return null;
  }

  const area = resolved.deliveryArea;
  const extraStoreFeePiasters =
    area.extraStoreFeePiastersOverride ?? settings.extraStoreFeePiasters;

  return {
    id: area.areaId,
    name: area.areaName,
    displayName: formatDeliveryAreaDisplayName(area.areaName, area.matchType),
    zoneId: area.zoneId,
    zoneName: area.zoneName,
    matchType: area.matchType,
    distanceMeters: area.distanceMeters,
    ...(settings.showDeliveryFeeBeforeCart
      ? {
          baseDeliveryFeePiasters: area.baseDeliveryFeePiasters,
          extraStoreFeePiasters,
        }
      : {}),
  };
}

export function createGeoRoutes(deps: GeoRoutesDeps = {}): Router {
  const router = Router();
  const resolveDeliveryAreaPreview =
    deps.resolveDeliveryAreaPreview ?? defaultResolveDeliveryAreaPreview;

  /** Public endpoint checking whether coordinates fall within a supported delivery region. */
  router.get(
    "/check",
    geoCheckLimiter,
    validate({ query: coordinatesQuery }),
    async (req, res) => {
      const query = req.validatedQuery as z.infer<typeof coordinatesQuery>;
      const coverage = checkServiceCoverage(query.lat, query.lng);
      const deliveryArea = coverage.supported
        ? await resolveDeliveryAreaPreview(query.lat, query.lng)
        : null;
      res.json({
        lat: query.lat,
        lng: query.lng,
        supported: coverage.supported,
        region: coverage.region,
        message: coverage.message,
        deliveryArea,
      });
    },
  );

  /**
   * Feeds the "use my current location" button and map pin movement: resolves city and address
   * alongside delivery coverage status so the client needs only one request.
   */
  router.get(
    "/reverse",
    geoReverseLimiter,
    validate({ query: reverseGeocodeQuery }),
    async (req, res) => {
      const query = req.validatedQuery as z.infer<typeof reverseGeocodeQuery>;
      const coverage = checkServiceCoverage(query.lat, query.lng);
      const [result, deliveryArea] = await Promise.all([
        reverseGeocode(query.lat, query.lng),
        coverage.supported
          ? resolveDeliveryAreaPreview(query.lat, query.lng)
          : Promise.resolve(null),
      ]);
      res.json({
        lat: query.lat,
        lng: query.lng,
        resolved: result !== null,
        city: result?.city ?? null,
        addressText: result?.addressText ?? null,
        supported: coverage.supported,
        region: coverage.region,
        coverageMessage: coverage.message,
        deliveryArea,
      });
    },
  );

  return router;
}

export const geoRoutes = createGeoRoutes();
