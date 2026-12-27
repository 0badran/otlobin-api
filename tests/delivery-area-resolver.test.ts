import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { INITIAL_DELIVERY_ZONE_SPECS } from "../src/db/seed.ts";
import { addressBody, addressPatchBody } from "../src/modules/customer/customer.schema.ts";
import {
  buildCustomerDeliveryAreaSummaries,
  OUTSIDE_CITY_AREA_LABEL,
} from "../src/modules/customer/addresses.routes.ts";
import {
  formatDeliveryAreaDisplayName,
  hasAreaBoundaryCode,
  pickDeliveryAreaForPoint,
  resolveAreaBoundaryCode,
  type DeliveryAreaCandidate,
} from "../src/services/delivery-area-resolver.service.ts";
import { checkServiceCoverage } from "../src/services/service-area.service.ts";
import { orderAreaLabel } from "../src/utils/order-area.ts";

function buildSeedCandidates(): DeliveryAreaCandidate[] {
  let areaId = 1;
  let zoneId = 1;
  const candidates: DeliveryAreaCandidate[] = [];

  for (const spec of INITIAL_DELIVERY_ZONE_SPECS) {
    const currentZoneId = zoneId++;
    for (const area of spec.areas) {
      candidates.push({
        areaId: areaId++,
        areaName: area.name,
        lat: area.lat,
        lng: area.lng,
        radiusMeters: area.radiusMeters,
        boundaryCode: area.boundaryCode ?? null,
        zoneId: currentZoneId,
        zoneName: spec.name,
        baseDeliveryFeePiasters: spec.baseDeliveryFeePiasters,
        extraStoreFeePiastersOverride: null,
      });
    }
  }

  return candidates;
}

describe("delivery-area resolver", () => {
  const candidates = buildSeedCandidates();

  it("validates that every seeded delivery area coordinate is inside service-regions.geojson", () => {
    assert.equal(candidates.length, 21);
    for (const c of candidates) {
      const cov = checkServiceCoverage(c.lat, c.lng);
      assert.equal(cov.supported, true, `${c.areaName} (${c.lat}, ${c.lng}) must be supported`);
      if (c.boundaryCode) {
        assert.equal(hasAreaBoundaryCode(c.boundaryCode), true);
        assert.equal(resolveAreaBoundaryCode(c.lat, c.lng), c.boundaryCode);
      }
    }
  });

  it("resolves Nabroh city via boundaryCode polygon even near southern edge and after renaming", () => {
    const renamed = candidates.map((c) =>
      c.boundaryCode === "nabroh_city" ? { ...c, areaName: "نبروه المركز" } : c,
    );
    // Southern edge inside Nabroh residential polygon, closer to Kafr El-Gineina center than Nabroh center
    const res = pickDeliveryAreaForPoint(31.0905, 31.31, renamed);
    assert.ok(res);
    assert.equal(res.boundaryCode, "nabroh_city");
    assert.equal(res.areaName, "نبروه المركز");
    assert.equal(res.matchType, "direct");
    assert.equal(res.baseDeliveryFeePiasters, 1500);
  });

  it("does not leak Nabroh city fee to neighboring villages outside its polygon", () => {
    const kafrGineina = pickDeliveryAreaForPoint(31.0829115, 31.3033742, candidates);
    assert.ok(kafrGineina);
    assert.equal(kafrGineina.areaName, "كفر الجنينة البحري");
    assert.equal(kafrGineina.matchType, "direct");
    assert.equal(kafrGineina.baseDeliveryFeePiasters, 4000);

    const ezbaHamraa = pickDeliveryAreaForPoint(31.0998836, 31.3188398, candidates);
    assert.ok(ezbaHamraa);
    assert.equal(ezbaHamraa.areaName, "العزبة الحمراء");
    assert.equal(ezbaHamraa.matchType, "direct");
    assert.equal(ezbaHamraa.baseDeliveryFeePiasters, 4000);
  });

  it("falls back to nearest village for Ezbet El-Sheikh Selim with matchType=nearest", () => {
    const res = pickDeliveryAreaForPoint(31.1041351, 31.2432851, candidates);
    assert.ok(res);
    assert.equal(res.areaName, "تيرة");
    assert.equal(res.matchType, "nearest");
    assert.equal(res.baseDeliveryFeePiasters, 6000);
    assert.ok(res.distanceMeters > 1000 && res.distanceMeters < 2000);
    assert.equal(formatDeliveryAreaDisplayName(res.areaName, res.matchType), "بالقرب من تيرة");
  });

  it("uses radiusMeters strictly for labeling and never to steal another village's pricing", () => {
    const inflated = candidates.map((c) =>
      c.areaName === "درين" ? { ...c, radiusMeters: 10000 } : c,
    );
    const res = pickDeliveryAreaForPoint(31.1041351, 31.2432851, inflated);
    assert.ok(res);
    // Still Tira (closer than Dirin), regardless of Dirin's inflated radiusMeters
    assert.equal(res.areaName, "تيرة");
    assert.equal(res.matchType, "nearest");
  });

  it("formats orderAreaLabel with 'بالقرب من' prefix only for nearest matches", () => {
    assert.equal(
      orderAreaLabel({
        areaId: 12,
        areaName: "تيرة",
        zoneId: 4,
        zoneName: "قرى مركز نبروه — النطاق الثالث",
        areaMatchType: "nearest",
        areaDistanceMeters: 1477,
        label: "البيت",
        street: "شارع رئيسي",
        phone: "01012345678",
        lat: 31.1041351,
        lng: 31.2432851,
      }),
      "بالقرب من تيرة",
    );

    assert.equal(
      orderAreaLabel({
        areaId: 3,
        areaName: "درين",
        zoneId: 2,
        zoneName: "قرى مركز نبروه — النطاق الأول",
        areaMatchType: "direct",
        label: "البيت",
        street: "شارع رئيسي",
        phone: "01012345678",
        lat: 31.0954453,
        lng: 31.2674074,
      }),
      "درين",
    );

    // Backward compatibility with legacy orders without areaMatchType
    assert.equal(
      orderAreaLabel({
        areaId: 3,
        areaName: "درين",
        zoneId: 2,
        zoneName: "قرى مركز نبروه — النطاق الأول",
        label: "البيت",
        street: "شارع رئيسي",
        phone: "01012345678",
        lat: 31.0954453,
        lng: 31.2674074,
      }),
      "درين",
    );
  });

  it("strips legacy areaId sent by customer in addressBody and addressPatchBody", () => {
    const parsedCreate = addressBody.parse({
      areaId: 1,
      label: "المنزل",
      street: "شارع الجمهورية",
      phone: "01012345678",
      lat: 31.1705834,
      lng: 31.3304838,
    });
    assert.equal("areaId" in parsedCreate, false);

    const parsedPatch = addressPatchBody.parse({ areaId: 1 });
    assert.equal("areaId" in parsedPatch, false);
    assert.deepEqual(parsedPatch, {});
  });

  it("summarizes public delivery-areas into Nabroh city and outside-city options only", () => {
    const rows = candidates.map((c) => ({
      area: { id: c.areaId, name: c.areaName, boundaryCode: c.boundaryCode },
      zone: {
        id: c.zoneId,
        name: c.zoneName,
        baseDeliveryFeePiasters: c.baseDeliveryFeePiasters,
        extraStoreFeePiastersOverride: c.extraStoreFeePiastersOverride,
      },
    }));

    const withFees = buildCustomerDeliveryAreaSummaries(rows, {
      showDeliveryFeeBeforeCart: true,
      extraStoreFeePiasters: 1000,
    });
    assert.equal(withFees.length, 2);
    assert.equal(withFees[0].name, "مدينة نبروه");
    assert.equal(withFees[0].baseDeliveryFeePiasters, 1500);
    assert.equal(withFees[0].description, "التوصيل يبدأ من 15 ج.م، +10 ج.م لكل محل إضافي");
    assert.equal(withFees[1].name, OUTSIDE_CITY_AREA_LABEL);
    assert.equal(withFees[1].baseDeliveryFeePiasters, 4000);
    assert.equal(withFees[1].description, "التوصيل يبدأ من 40 ج.م، +10 ج.م لكل محل إضافي");

    const withoutFees = buildCustomerDeliveryAreaSummaries(rows, {
      showDeliveryFeeBeforeCart: false,
      extraStoreFeePiasters: 1000,
    });
    assert.equal(withoutFees.length, 2);
    assert.equal("baseDeliveryFeePiasters" in withoutFees[0], false);
    assert.equal("description" in withoutFees[1], false);
  });
});
