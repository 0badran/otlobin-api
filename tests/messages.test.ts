import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { z } from "zod";
import { MESSAGES } from "../src/locales/ar.ts";
import { zodEgyptianErrorMap } from "../src/locales/zod-eg.ts";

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
      "إنت بعيد عن المحل بـ 500 متر (المسموح لحد 200 متر بس)",
    );
    assert.equal(
      MESSAGES.validation.invalidBirthDate(16, 80),
      "دخل تاريخ ميلاد صح (العمر لازم يكون بين 16 و 80 سنة)",
    );
    assert.equal(
      MESSAGES.cart.maxStoresExceeded(4),
      "مينفعش تطلب من أكتر من 4 محلات في طلب واحد",
    );
    assert.equal(MESSAGES.orders.minOrderNotMet(50), "أقل قيمة للطلب هي 50 جنيه");
    assert.equal(MESSAGES.orders.stopOtpInvalid("الاستلام"), "كود الاستلام (4 أرقام) غلط");
  });

  it("formats Zod validation errors in Egyptian Arabic", () => {
    const schema = z.object({
      name: z.string().min(3),
      count: z.number().int(),
    });
    const parsed = schema.safeParse({ name: "أ", count: "abc" }, { error: zodEgyptianErrorMap });
    assert.equal(parsed.success, false);
    const flattened = parsed.error.flatten();
    assert.equal(flattened.fieldErrors.name?.[0], "لازم يكون 3 حروف على الأقل");
    assert.equal(flattened.fieldErrors.count?.[0], "لازم تدخل رقم صح");
  });
});
