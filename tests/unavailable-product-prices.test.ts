import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DISCOUNT_TYPES } from "../src/config/constants.ts";
import { toCustomerVariantView } from "../src/modules/customer/catalog.routes.ts";
import { customerCartView } from "../src/services/customer-view.service.ts";
import type { CartPreviewResult } from "../src/services/cart-pricing.service.ts";

describe("unavailable product prices for customers", () => {
  const sampleVariant = {
    id: 20,
    label: "عبوة 1 لتر",
    unitType: "pack",
    pricePiasters: 5000,
    discountType: DISCOUNT_TYPES.PERCENTAGE,
    discountValue: 10,
    discountEndsAt: new Date("2026-12-31T21:59:59.000Z"),
    isAvailable: true,
  };
  const now = new Date("2026-12-29T10:00:00.000Z");

  it("returns prices and discount info when both product and variant are available", () => {
    const view = toCustomerVariantView(true, sampleVariant, now);

    assert.equal(view.isAvailable, true);
    assert.equal(view.pricePiasters, 5000);
    assert.equal(view.finalPricePiasters, 4500);
    assert.equal(view.discountType, DISCOUNT_TYPES.PERCENTAGE);
    assert.equal(view.discountValue, 10);
    assert.deepEqual(view.discountEndsAt, sampleVariant.discountEndsAt);
  });

  it("hides prices and discount info when the product is unavailable", () => {
    const view = toCustomerVariantView(false, sampleVariant, now);

    assert.equal(view.isAvailable, false);
    assert.equal(view.pricePiasters, null);
    assert.equal(view.finalPricePiasters, null);
    assert.equal(view.discountType, null);
    assert.equal(view.discountValue, null);
    assert.equal(view.discountEndsAt, null);
  });

  it("hides prices and discount info when the variant is unavailable", () => {
    const view = toCustomerVariantView(true, { ...sampleVariant, isAvailable: false }, now);

    assert.equal(view.isAvailable, false);
    assert.equal(view.pricePiasters, null);
    assert.equal(view.finalPricePiasters, null);
    assert.equal(view.discountType, null);
    assert.equal(view.discountValue, null);
    assert.equal(view.discountEndsAt, null);
  });

  it("hides prices for unavailable items in customerCartView while preserving available items", () => {
    const preview: CartPreviewResult = {
      cartId: 7,
      stores: [
        {
          storeId: 1,
          storeName: "سوبر ماركت البركة",
          categoryId: 1,
          isCurrentlyOpen: true,
          hasUnavailableItems: true,
          subtotalPiasters: 4500,
          commissionPiasters: 450,
          driverPayStorePiasters: 4050,
          items: [
            {
              cartItemId: 1,
              productId: 10,
              variantId: 20,
              masterProductId: null,
              barcode: null,
              productName: "متاح",
              variantLabel: "1 لتر",
              variantCount: 1,
              unitType: "pack",
              quantity: 1,
              notes: null,
              unitPricePiasters: 5000,
              finalUnitPricePiasters: 4500,
              totalPricePiasters: 4500,
              commissionRateBps: 1000,
              commissionPiasters: 450,
              isAvailable: true,
              unavailableReason: null,
              unavailableMessage: null,
              imageUrl: null,
            },
            {
              cartItemId: 2,
              productId: 11,
              variantId: 21,
              masterProductId: null,
              barcode: null,
              productName: "غير متاح",
              variantLabel: "1 لتر",
              variantCount: 1,
              unitType: "pack",
              quantity: 2,
              notes: null,
              unitPricePiasters: 3000,
              finalUnitPricePiasters: 2500,
              totalPricePiasters: 5000,
              commissionRateBps: 1000,
              commissionPiasters: 500,
              isAvailable: false,
              unavailableReason: "PRODUCT_PAUSED",
              unavailableMessage: "أوقف المتجر هذا المنتج مؤقتاً",
              imageUrl: null,
            },
          ],
        },
      ],
      hasUnavailableItems: true,
      stopsCount: 1,
      subtotalPiasters: 4500,
      deliveryFeeBreakdown: null,
      deliveryCoverageError: null,
      appliedDebtPiasters: 0,
      totalCustomerDuePiasters: 4500,
      totalDriverPayStoresPiasters: 4050,
      totalPlatformCommissionPiasters: 450,
      estimatedMinutes: 25,
      minOrderCheck: { enabled: false, minAmountPiasters: null, satisfied: true },
      maxOrderCheck: { enabled: false, maxAmountPiasters: null, satisfied: true },
    };

    const view = customerCartView(preview);
    const [availableItem, unavailableItem] = view.stores[0].items;

    assert.equal(availableItem.unitPricePiasters, 5000);
    assert.equal(availableItem.finalUnitPricePiasters, 4500);
    assert.equal(availableItem.totalPricePiasters, 4500);

    assert.equal(unavailableItem.isAvailable, false);
    assert.equal(unavailableItem.unitPricePiasters, null);
    assert.equal(unavailableItem.finalUnitPricePiasters, null);
    assert.equal(unavailableItem.totalPricePiasters, null);
  });
});
