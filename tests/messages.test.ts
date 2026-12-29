import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MESSAGES } from "../src/locales/ar.ts";

function collectStringLeaves(
  node: Record<string, unknown>,
  prefix = "",
): Array<{ path: string; value: string }> {
  const result: Array<{ path: string; value: string }> = [];
  for (const [key, value] of Object.entries(node)) {
    const currentPath = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") {
      result.push({ path: currentPath, value });
    } else if (value && typeof value === "object") {
      result.push(...collectStringLeaves(value as Record<string, unknown>, currentPath));
    }
  }
  return result;
}

describe("centralized Arabic messages (src/locales/ar.ts)", () => {
  const leaves = collectStringLeaves(MESSAGES as unknown as Record<string, unknown>);

  it("contains only non-empty Arabic user-facing strings", () => {
    assert.ok(leaves.length > 100, "Expected centralized messages dictionary to be populated");
    for (const { path, value } of leaves) {
      assert.ok(value.trim().length > 0, `Empty message at ${path}`);
      assert.ok(/[\u0600-\u06FF]/.test(value), `Message at ${path} should contain Arabic text: ${value}`);
    }
  });

  it("formats parameterized messages accurately", () => {
    assert.equal(
      MESSAGES.driver.outOfGeofence(500, 200),
      "أنت على بُعد 500 متر من المتجر (الحد الأقصى المسموح به 200 متر)",
    );
    assert.equal(
      MESSAGES.validation.invalidBirthDate(16, 80),
      "يرجى إدخال تاريخ ميلاد صحيح لعمر يتراوح بين 16 و 80 سنة",
    );
    assert.equal(
      MESSAGES.cart.maxStoresExceeded(4),
      "لا يمكن الطلب من أكثر من 4 متاجر في طلب واحد",
    );
    assert.equal(MESSAGES.orders.minOrderNotMet(50), "الحد الأدنى لقيمة الطلب هو 50 جنيه");
    assert.equal(MESSAGES.orders.stopOtpInvalid("الاستلام"), "رمز الاستلام المكون من 4 أرقام غير صحيح");
  });
});
