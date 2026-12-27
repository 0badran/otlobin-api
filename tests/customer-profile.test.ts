import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildPostmanCollection } from "../src/docs/postman.ts";
import {
  customerPasswordBody,
  customerProfilePatchBody,
} from "../src/modules/customer/customer.schema.ts";

describe("customer profile update schemas", () => {
  it("validates customerProfilePatchBody with optional name and Egyptian phone in English and Arabic digits", () => {
    assert.deepEqual(
      customerProfilePatchBody.parse({ name: "أحمد محمد", phone: "01012345678" }),
      {
        name: "أحمد محمد",
        phone: "01012345678",
      },
    );
    assert.deepEqual(customerProfilePatchBody.parse({ phone: "٠١٠١٢٣٤٥٦٧٨" }), {
      phone: "01012345678",
    });
    assert.deepEqual(customerProfilePatchBody.parse({ phone: null }), {
      phone: null,
    });
    assert.deepEqual(customerProfilePatchBody.parse({}), {});
    assert.equal(customerProfilePatchBody.safeParse({ phone: "12345" }).success, false);
    assert.equal(customerProfilePatchBody.safeParse({ name: "أ" }).success, false);
  });

  it("allows omitting currentPassword in customerPasswordBody for OAuth accounts", () => {
    const oauthSet = customerPasswordBody.safeParse({ newPassword: "StrongPassword123!" });
    assert.equal(oauthSet.success, true);

    const change = customerPasswordBody.safeParse({
      currentPassword: "OldPassword123!",
      newPassword: "NewPassword123!",
    });
    assert.equal(change.success, true);

    const weak = customerPasswordBody.safeParse({ newPassword: "123" });
    assert.equal(weak.success, false);
  });
});

describe("customer Postman collection sync", () => {
  it("includes unified profile update (with avatar) and password endpoints without phone OTP routes", () => {
    const customerCol = buildPostmanCollection("customer");
    const profileFolder = customerCol.item.find((f) => f.name === "03 - Profile & Addresses");
    assert.ok(profileFolder && "item" in profileFolder);

    const entries = profileFolder.item.map((r) => `${r.request.method} ${r.request.url.raw}`);
    assert.ok(entries.some((e) => e === "PATCH {{baseUrl}}/api/v1/customer/me"));
    assert.ok(entries.some((e) => e === "PATCH {{baseUrl}}/api/v1/customer/me/password"));
    assert.equal(
      entries.some((e) => e.includes("/api/v1/customer/me/phone/")),
      false,
    );

    const patchProfile = profileFolder.item.find(
      (r) => r.request.method === "PATCH" && r.request.url.raw === "{{baseUrl}}/api/v1/customer/me",
    );
    assert.ok(patchProfile?.request.body && patchProfile.request.body.mode === "formdata");
    const keys = patchProfile.request.body.formdata.map((p) => `${p.key}:${p.type}`);
    assert.ok(keys.includes("name:text"));
    assert.ok(keys.includes("phone:text"));
    assert.ok(keys.includes("avatar:file"));
  });
});
