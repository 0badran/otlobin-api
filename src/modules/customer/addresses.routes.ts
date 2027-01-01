import { and, asc, desc, eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { USER_ROLES } from "../../config/constants.ts";
import { db, type DbTransaction } from "../../db/index.ts";
import { addresses, deliveryAreas, deliveryZones } from "../../db/schema/index.ts";
import { requireAuth, requireRoles } from "../../middlewares/auth.middleware.ts";
import { validate } from "../../middlewares/validate.middleware.ts";
import { getPlatformSettingsRow } from "../../services/cart-pricing.service.ts";
import {
  loadActiveDeliveryAreaCandidates,
  pickDeliveryAreaForPoint,
  resolveDeliveryAreaByCoords,
} from "../../services/delivery-area-resolver.service.ts";
import { resolveServiceRegion } from "../../services/service-area.service.ts";
import { MESSAGES } from "../../locales/ar.ts";
import { notFound } from "../../utils/errors.ts";
import { addressBody, addressPatchBody, customerIdParam } from "./customer.schema.ts";

export const addressesRouter = Router();

async function clearDefaultAddresses(tx: DbTransaction, userId: number): Promise<void> {
  await tx.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, userId));
}

export interface DeliveryAreaZoneRow {
  area: {
    id: number;
    name: string;
    boundaryCode: string | null;
  };
  zone: {
    id: number;
    name: string;
    baseDeliveryFeePiasters: number;
    extraStoreFeePiastersOverride: number | null;
  };
}

export const OUTSIDE_CITY_AREA_LABEL = "خارج مدينة نبروه (القرى التابعة للمدينة)";

/**
 * Summarizes active delivery areas into two display cards for the customer app:
 * Nabroh city vs. outside Nabroh city (starting from the lowest village fee).
 * Actual address pricing still resolves against all active areas/zones from `(lat, lng)`.
 */
export function buildCustomerDeliveryAreaSummaries(
  rows: DeliveryAreaZoneRow[],
  settings: {
    showDeliveryFeeBeforeCart: boolean;
    extraStoreFeePiasters: number;
  },
) {
  if (rows.length === 0) {
    return [];
  }

  const byCheapest = (a: DeliveryAreaZoneRow, b: DeliveryAreaZoneRow) =>
    a.zone.baseDeliveryFeePiasters - b.zone.baseDeliveryFeePiasters || a.area.id - b.area.id;

  const cityRow =
    rows.find((r) => r.area.boundaryCode === "nabroh_city") ??
    [...rows].sort(byCheapest)[0];
  const villageRows = rows.filter((r) => r.area.id !== cityRow.area.id);
  const minVillageRow = villageRows.length > 0 ? [...villageRows].sort(byCheapest)[0] : null;

  const formatEntry = (row: DeliveryAreaZoneRow, overrideLabel?: string) => {
    const extraStoreFeePiasters =
      row.zone.extraStoreFeePiastersOverride ?? settings.extraStoreFeePiasters;
    return {
      id: row.area.id,
      name: overrideLabel ?? row.area.name,
      zoneId: row.zone.id,
      zoneName: overrideLabel ?? row.zone.name,
      ...(settings.showDeliveryFeeBeforeCart
        ? {
            baseDeliveryFeePiasters: row.zone.baseDeliveryFeePiasters,
            extraStoreFeePiasters,
            description: MESSAGES.geo.deliveryFeeSummary(
              row.zone.baseDeliveryFeePiasters / 100,
              extraStoreFeePiasters / 100,
            ),
          }
        : {}),
    };
  };

  const summaries = [formatEntry(cityRow)];
  if (minVillageRow) {
    summaries.push(formatEntry(minVillageRow, OUTSIDE_CITY_AREA_LABEL));
  }
  return summaries;
}

// Delivery areas (2-option reference summary only — actual pricing resolves from coordinates)
addressesRouter.get("/delivery-areas", async (_req, res) => {
  const settings = await getPlatformSettingsRow();
  const rows = await db
    .select({ area: deliveryAreas, zone: deliveryZones })
    .from(deliveryAreas)
    .innerJoin(deliveryZones, eq(deliveryAreas.deliveryZoneId, deliveryZones.id))
    .where(and(eq(deliveryAreas.isActive, true), eq(deliveryZones.isActive, true)))
    .orderBy(asc(deliveryAreas.id));

  res.json({
    showDeliveryFeeBeforeCart: settings.showDeliveryFeeBeforeCart,
    areas: buildCustomerDeliveryAreaSummaries(rows, settings),
  });
});

addressesRouter.get(
  "/addresses",
  requireAuth,
  requireRoles(USER_ROLES.CUSTOMER),
  async (req, res) => {
    const [rows, candidates] = await Promise.all([
      db
        .select({ address: addresses, areaName: deliveryAreas.name })
        .from(addresses)
        .innerJoin(deliveryAreas, eq(addresses.areaId, deliveryAreas.id))
        .where(eq(addresses.userId, req.user!.id))
        .orderBy(desc(addresses.isDefault), desc(addresses.id)),
      loadActiveDeliveryAreaCandidates(db),
    ]);

    res.json({
      addresses: rows.map((r) => {
        const region = resolveServiceRegion(r.address.lat, r.address.lng);
        const resolved = region
          ? pickDeliveryAreaForPoint(r.address.lat, r.address.lng, candidates)
          : null;
        return {
          ...r.address,
          areaId: resolved ? resolved.areaId : r.address.areaId,
          areaName: resolved ? resolved.areaName : r.areaName,
          zoneId: resolved ? resolved.zoneId : null,
          zoneName: resolved ? resolved.zoneName : null,
          areaMatchType: resolved ? resolved.matchType : null,
          areaDistanceMeters: resolved ? resolved.distanceMeters : null,
          isSupported: resolved !== null,
        };
      }),
    });
  },
);

addressesRouter.post(
  "/addresses",
  requireAuth,
  requireRoles(USER_ROLES.CUSTOMER),
  validate({ body: addressBody }),
  async (req, res) => {
    const body = req.body as z.infer<typeof addressBody>;
    const { deliveryArea } = await resolveDeliveryAreaByCoords(db, body.lat, body.lng);

    const created = await db.transaction(async (tx) => {
      if (body.isDefault) {
        await clearDefaultAddresses(tx, req.user!.id);
      }
      const [addr] = await tx
        .insert(addresses)
        .values({
          userId: req.user!.id,
          areaId: deliveryArea.areaId,
          label: body.label,
          street: body.street,
          building: body.building ?? null,
          floor: body.floor ?? null,
          apartment: body.apartment ?? null,
          landmark: body.landmark ?? null,
          phone: body.phone,
          secondaryPhone: body.secondaryPhone ?? null,
          lat: body.lat,
          lng: body.lng,
          isDefault: body.isDefault ?? false,
        })
        .returning();
      return addr;
    });

    res.status(201).json({
      address: {
        ...created,
        areaName: deliveryArea.areaName,
        zoneId: deliveryArea.zoneId,
        zoneName: deliveryArea.zoneName,
        areaMatchType: deliveryArea.matchType,
        areaDistanceMeters: deliveryArea.distanceMeters,
        isSupported: true,
      },
    });
  },
);

addressesRouter.patch(
  "/addresses/:id",
  requireAuth,
  requireRoles(USER_ROLES.CUSTOMER),
  validate({ params: customerIdParam, body: addressPatchBody }),
  async (req, res) => {
    const addressId = Number(req.params.id);
    const body = req.body as z.infer<typeof addressPatchBody>;

    const [existing] = await db
      .select()
      .from(addresses)
      .where(and(eq(addresses.id, addressId), eq(addresses.userId, req.user!.id)));
    if (!existing) throw notFound(MESSAGES.customer.addressNotFound);

    const coordsChanged = body.lat !== undefined || body.lng !== undefined;
    const nextLat = body.lat ?? existing.lat;
    const nextLng = body.lng ?? existing.lng;
    const { deliveryArea } = coordsChanged
      ? await resolveDeliveryAreaByCoords(db, nextLat, nextLng)
      : { deliveryArea: null };

    const updatePayload: Partial<typeof addresses.$inferInsert> = {};
    if (body.label !== undefined) updatePayload.label = body.label;
    if (body.street !== undefined) updatePayload.street = body.street;
    if (body.building !== undefined) updatePayload.building = body.building;
    if (body.floor !== undefined) updatePayload.floor = body.floor;
    if (body.apartment !== undefined) updatePayload.apartment = body.apartment;
    if (body.landmark !== undefined) updatePayload.landmark = body.landmark;
    if (body.phone !== undefined) updatePayload.phone = body.phone;
    if (body.secondaryPhone !== undefined) updatePayload.secondaryPhone = body.secondaryPhone;
    if (body.lat !== undefined) updatePayload.lat = body.lat;
    if (body.lng !== undefined) updatePayload.lng = body.lng;
    if (body.isDefault !== undefined) updatePayload.isDefault = body.isDefault;
    if (deliveryArea) updatePayload.areaId = deliveryArea.areaId;

    // Guard against empty PATCH bodies (e.g., stripped legacy areaId-only payloads).
    if (Object.keys(updatePayload).length === 0) {
      const candidates = await loadActiveDeliveryAreaCandidates(db);
      const region = resolveServiceRegion(existing.lat, existing.lng);
      const resolved = region
        ? pickDeliveryAreaForPoint(existing.lat, existing.lng, candidates)
        : null;
      res.json({
        address: {
          ...existing,
          areaId: resolved ? resolved.areaId : existing.areaId,
          areaName: resolved ? resolved.areaName : null,
          zoneId: resolved ? resolved.zoneId : null,
          zoneName: resolved ? resolved.zoneName : null,
          areaMatchType: resolved ? resolved.matchType : null,
          areaDistanceMeters: resolved ? resolved.distanceMeters : null,
          isSupported: resolved !== null,
        },
      });
      return;
    }

    const updated = await db.transaction(async (tx) => {
      if (body.isDefault) {
        await clearDefaultAddresses(tx, req.user!.id);
      }
      const [addr] = await tx
        .update(addresses)
        .set(updatePayload)
        .where(and(eq(addresses.id, addressId), eq(addresses.userId, req.user!.id)))
        .returning();
      return addr;
    });

    const finalResolved =
      deliveryArea ??
      (resolveServiceRegion(updated.lat, updated.lng)
        ? pickDeliveryAreaForPoint(
            updated.lat,
            updated.lng,
            await loadActiveDeliveryAreaCandidates(db),
          )
        : null);

    res.json({
      address: {
        ...updated,
        areaName: finalResolved ? finalResolved.areaName : null,
        zoneId: finalResolved ? finalResolved.zoneId : null,
        zoneName: finalResolved ? finalResolved.zoneName : null,
        areaMatchType: finalResolved ? finalResolved.matchType : null,
        areaDistanceMeters: finalResolved ? finalResolved.distanceMeters : null,
        isSupported: finalResolved !== null,
      },
    });
  },
);

addressesRouter.delete(
  "/addresses/:id",
  requireAuth,
  requireRoles(USER_ROLES.CUSTOMER),
  validate({ params: customerIdParam }),
  async (req, res) => {
    const addressId = Number(req.params.id);
    const deleted = await db
      .delete(addresses)
      .where(and(eq(addresses.id, addressId), eq(addresses.userId, req.user!.id)))
      .returning();
    if (deleted.length === 0) throw notFound(MESSAGES.customer.addressNotFound);
    res.json({ message: MESSAGES.customer.addressDeleted });
  },
);
