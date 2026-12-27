import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildPreparedStopItems, computeStopPayoutSplit } from "../src/services/pricing.service.ts";

describe("stop payout rounding to nearest whole EGP (Banker's rounding)", () => {
  it("rounds exact .50 ties to the nearest even whole EGP", () => {
    // 45.00 - 4.50 = 40.50 -> 40.00 (even), commission = 5.00
    assert.deepEqual(computeStopPayoutSplit(4500, 450), {
      driverPayStorePiasters: 4000,
      commissionPiasters: 500,
    });
    // 15.00 - 1.50 = 13.50 -> 14.00 (even), commission = 1.00
    assert.deepEqual(computeStopPayoutSplit(1500, 150), {
      driverPayStorePiasters: 1400,
      commissionPiasters: 100,
    });
    // 25.00 - 2.50 = 22.50 -> 22.00 (even), commission = 3.00
    assert.deepEqual(computeStopPayoutSplit(2500, 250), {
      driverPayStorePiasters: 2200,
      commissionPiasters: 300,
    });
    // 35.00 - 3.50 = 31.50 -> 32.00 (even), commission = 3.00
    assert.deepEqual(computeStopPayoutSplit(3500, 350), {
      driverPayStorePiasters: 3200,
      commissionPiasters: 300,
    });
    // 46.00 - 4.60 = 41.40 -> 41.00 (< .50), commission = 5.00
    assert.deepEqual(computeStopPayoutSplit(4600, 460), {
      driverPayStorePiasters: 4100,
      commissionPiasters: 500,
    });
  });

  it("keeps exact whole EGP payouts unchanged", () => {
    const split = computeStopPayoutSplit(9000, 900);
    assert.deepEqual(split, {
      driverPayStorePiasters: 8100,
      commissionPiasters: 900,
    });
  });

  it("rounds down below .50 and up above .50 while preserving subtotal invariant", () => {
    assert.deepEqual(computeStopPayoutSplit(10000, 765), {
      driverPayStorePiasters: 9200,
      commissionPiasters: 800,
    });
    assert.deepEqual(computeStopPayoutSplit(10000, 735), {
      driverPayStorePiasters: 9300,
      commissionPiasters: 700,
    });
    assert.deepEqual(computeStopPayoutSplit(5000, 951), {
      driverPayStorePiasters: 4000,
      commissionPiasters: 1000,
    });
    assert.deepEqual(computeStopPayoutSplit(5000, 949), {
      driverPayStorePiasters: 4100,
      commissionPiasters: 900,
    });
  });

  it("clamps payout to subtotal when subtotal is not a multiple of 100 piasters", () => {
    assert.deepEqual(computeStopPayoutSplit(4550, 0), {
      driverPayStorePiasters: 4550,
      commissionPiasters: 0,
    });
    assert.deepEqual(computeStopPayoutSplit(0, 0), {
      driverPayStorePiasters: 0,
      commissionPiasters: 0,
    });
    assert.deepEqual(computeStopPayoutSplit(4550, 455), {
      driverPayStorePiasters: 4100,
      commissionPiasters: 450,
    });
  });

  it("applies nearest-EGP rounding in buildPreparedStopItems", () => {
    const prepared = buildPreparedStopItems(
      [
        {
          quantity: 1,
          notes: null,
          product: {
            id: 1,
            masterProductId: null,
            barcode: null,
            name: "منتج",
            isAvailable: true,
            isArchived: false,
            commissionBpsOverride: 1000,
            maxQtyPerOrder: null,
          },
          variant: {
            id: 10,
            label: "قطعة",
            unitType: "piece",
            pricePiasters: 4500,
            discountType: "none",
            discountValue: 0,
            discountEndsAt: null,
            isAvailable: true,
            isArchived: false,
          },
        },
      ],
      null,
      null,
      1000,
    );

    assert.equal(prepared.subtotalPiasters, 4500);
    assert.equal(prepared.driverPayStorePiasters, 4000);
    assert.equal(prepared.commissionPiasters, 500);
  });
});
