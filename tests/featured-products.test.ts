import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sortFeaturedProductsOpenFirst } from "../src/modules/customer/catalog.routes.ts";

describe("sortFeaturedProductsOpenFirst", () => {
  it("places open stores before closed stores while preserving relative featured order", () => {
    const input = [
      { productId: 1, featuredSortOrder: 0, isOpen: false },
      { productId: 2, featuredSortOrder: 1, isOpen: true },
      { productId: 3, featuredSortOrder: 2, isOpen: false },
      { productId: 4, featuredSortOrder: 3, isOpen: true },
    ];

    const result = sortFeaturedProductsOpenFirst(input);

    assert.deepEqual(
      result.map((item) => item.productId),
      [2, 4, 1, 3],
    );
    // Does not mutate input array.
    assert.deepEqual(
      input.map((item) => item.productId),
      [1, 2, 3, 4],
    );
  });

  it("keeps original order when all stores share the same open state", () => {
    const allOpen = [
      { productId: 10, isOpen: true },
      { productId: 20, isOpen: true },
    ];
    assert.deepEqual(
      sortFeaturedProductsOpenFirst(allOpen).map((item) => item.productId),
      [10, 20],
    );

    const allClosed = [
      { productId: 30, isOpen: false },
      { productId: 40, isOpen: false },
    ];
    assert.deepEqual(
      sortFeaturedProductsOpenFirst(allClosed).map((item) => item.productId),
      [30, 40],
    );
  });
});
