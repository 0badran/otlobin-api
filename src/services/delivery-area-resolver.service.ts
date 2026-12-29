import fs from "node:fs";
import { and, asc, eq, isNotNull } from "drizzle-orm";
import type { DbOrTx } from "../db/index.ts";
import { deliveryAreas, deliveryZones } from "../db/schema/index.ts";
import { MESSAGES } from "../locales/ar.ts";
import { badRequest } from "../utils/errors.ts";
import { haversineDistanceMeters } from "./geo.service.ts";
import {
  assertPointInServiceArea,
  computeBbox,
  isPointInPolygon,
  isValidPosition,
  resolveServiceRegion,
  type BoundingBox,
  type MultiPolygonCoords,
  type PolygonCoords,
  type ServiceRegionInfo,
} from "./service-area.service.ts";

export type AreaMatchType = "direct" | "nearest";

export interface DeliveryAreaCandidate {
  areaId: number;
  areaName: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  boundaryCode: string | null;
  zoneId: number;
  zoneName: string;
  baseDeliveryFeePiasters: number;
  extraStoreFeePiastersOverride: number | null;
}

export interface ResolvedDeliveryArea extends DeliveryAreaCandidate {
  matchType: AreaMatchType;
  distanceMeters: number;
}

interface AreaBoundaryFeature {
  type: "Feature";
  properties: { code: string; name?: string; source?: string };
  geometry:
    | { type: "Polygon"; coordinates: PolygonCoords }
    | { type: "MultiPolygon"; coordinates: MultiPolygonCoords };
}

interface AreaBoundaryCollection {
  type: "FeatureCollection";
  features: AreaBoundaryFeature[];
}

interface IndexedAreaBoundary {
  code: string;
  polygons: PolygonCoords[];
  bbox: BoundingBox;
}

function loadAreaBoundaries(): IndexedAreaBoundary[] {
  const fileUrl = new URL("../data/area-boundaries.geojson", import.meta.url);
  const raw = JSON.parse(fs.readFileSync(fileUrl, "utf8")) as unknown;

  if (
    typeof raw !== "object" ||
    raw === null ||
    !("type" in raw) ||
    raw.type !== "FeatureCollection" ||
    !("features" in raw) ||
    !Array.isArray(raw.features)
  ) {
    throw new Error("Invalid area-boundaries.geojson: expected FeatureCollection");
  }

  const collection = raw as AreaBoundaryCollection;
  return collection.features.map((feature, index) => {
    const code = feature.properties?.code?.trim();
    if (!code) {
      throw new Error(`Invalid area boundary code at feature index ${index}`);
    }

    const geometry = feature.geometry;
    if (!geometry || (geometry.type !== "Polygon" && geometry.type !== "MultiPolygon")) {
      throw new Error(`Invalid geometry type at feature index ${index}`);
    }

    const polygons: PolygonCoords[] =
      geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;

    for (const polygon of polygons) {
      for (const ring of polygon) {
        if (ring.length < 4 || !ring.every(isValidPosition)) {
          throw new Error(`Invalid polygon ring at feature index ${index}`);
        }
      }
    }

    return {
      code,
      polygons,
      bbox: computeBbox(polygons),
    };
  });
}

const indexedAreaBoundaries = loadAreaBoundaries();
const knownBoundaryCodes = new Set(indexedAreaBoundaries.map((b) => b.code));

export function hasAreaBoundaryCode(code: string): boolean {
  return knownBoundaryCodes.has(code);
}

export function resolveAreaBoundaryCode(lat: number, lng: number): string | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }
  for (const boundary of indexedAreaBoundaries) {
    const [minLng, minLat, maxLng, maxLat] = boundary.bbox;
    if (lng < minLng || lng > maxLng || lat < minLat || lat > maxLat) {
      continue;
    }
    for (const polygon of boundary.polygons) {
      if (isPointInPolygon(lng, lat, polygon)) {
        return boundary.code;
      }
    }
  }
  return null;
}

export function formatDeliveryAreaDisplayName(
  areaName: string,
  matchType: AreaMatchType,
): string {
  const trimmed = areaName.trim();
  return matchType === "nearest" ? `بالقرب من ${trimmed}` : trimmed;
}

/**
 * Pure delivery area selector:
 * 1. If `(lat, lng)` lies inside a polygon in `area-boundaries.geojson` and an active candidate
 *    matches its `boundaryCode`, that candidate wins immediately with `matchType: "direct"`.
 * 2. Otherwise, pick the closest non-boundary-locked candidate by Haversine distance (falling back
 *    to all candidates if none are unlocked), breaking ties deterministically by smallest `areaId`.
 *    `radiusMeters` controls only the `"direct"` vs `"nearest"` label and never changes pricing.
 */
export function pickDeliveryAreaForPoint(
  lat: number,
  lng: number,
  candidates: DeliveryAreaCandidate[],
): ResolvedDeliveryArea | null {
  if (candidates.length === 0 || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }

  const boundaryCode = resolveAreaBoundaryCode(lat, lng);
  if (boundaryCode) {
    const matched = candidates
      .filter((c) => c.boundaryCode === boundaryCode)
      .sort((a, b) => a.areaId - b.areaId)[0];
    if (matched) {
      return {
        ...matched,
        matchType: "direct",
        distanceMeters: haversineDistanceMeters(lat, lng, matched.lat, matched.lng),
      };
    }
  }

  const nonBoundaryCandidates = candidates.filter(
    (c) => !c.boundaryCode || !knownBoundaryCodes.has(c.boundaryCode),
  );
  const pool = nonBoundaryCandidates.length > 0 ? nonBoundaryCandidates : candidates;

  let winner: DeliveryAreaCandidate | null = null;
  let winnerDistance = Infinity;

  for (const candidate of pool) {
    const distance = haversineDistanceMeters(lat, lng, candidate.lat, candidate.lng);
    if (
      distance < winnerDistance ||
      (distance === winnerDistance && winner !== null && candidate.areaId < winner.areaId)
    ) {
      winner = candidate;
      winnerDistance = distance;
    }
  }

  if (!winner) {
    return null;
  }

  return {
    ...winner,
    matchType: winnerDistance <= winner.radiusMeters ? "direct" : "nearest",
    distanceMeters: winnerDistance,
  };
}

export async function loadActiveDeliveryAreaCandidates(
  executor: DbOrTx,
): Promise<DeliveryAreaCandidate[]> {
  const rows = await executor
    .select({
      areaId: deliveryAreas.id,
      areaName: deliveryAreas.name,
      lat: deliveryAreas.lat,
      lng: deliveryAreas.lng,
      radiusMeters: deliveryAreas.radiusMeters,
      boundaryCode: deliveryAreas.boundaryCode,
      zoneId: deliveryZones.id,
      zoneName: deliveryZones.name,
      baseDeliveryFeePiasters: deliveryZones.baseDeliveryFeePiasters,
      extraStoreFeePiastersOverride: deliveryZones.extraStoreFeePiastersOverride,
    })
    .from(deliveryAreas)
    .innerJoin(deliveryZones, eq(deliveryAreas.deliveryZoneId, deliveryZones.id))
    .where(
      and(
        eq(deliveryAreas.isActive, true),
        eq(deliveryZones.isActive, true),
        isNotNull(deliveryAreas.lat),
        isNotNull(deliveryAreas.lng),
      ),
    )
    .orderBy(asc(deliveryAreas.id));

  return rows.map((r) => ({
    ...r,
    lat: r.lat!,
    lng: r.lng!,
  }));
}

export async function resolveDeliveryAreaByCoords(
  executor: DbOrTx,
  lat: number,
  lng: number,
): Promise<{
  region: ServiceRegionInfo;
  deliveryArea: ResolvedDeliveryArea;
}> {
  const region = assertPointInServiceArea(lat, lng);
  const candidates = await loadActiveDeliveryAreaCandidates(executor);
  const deliveryArea = pickDeliveryAreaForPoint(lat, lng, candidates);
  if (!deliveryArea) {
    throw badRequest(MESSAGES.geo.noActiveDeliveryArea, "NO_ACTIVE_DELIVERY_AREA");
  }
  return { region, deliveryArea };
}

export async function tryResolveDeliveryAreaByCoords(
  executor: DbOrTx,
  lat: number,
  lng: number,
): Promise<{
  region: ServiceRegionInfo;
  deliveryArea: ResolvedDeliveryArea;
} | null> {
  const region = resolveServiceRegion(lat, lng);
  if (!region) {
    return null;
  }
  const candidates = await loadActiveDeliveryAreaCandidates(executor);
  const deliveryArea = pickDeliveryAreaForPoint(lat, lng, candidates);
  if (!deliveryArea) {
    return null;
  }
  return { region, deliveryArea };
}
