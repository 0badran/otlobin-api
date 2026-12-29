import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { driverProfileBody } from "../src/modules/driver/driver.schema.ts";
import { updateCompanyDriverBody } from "../src/modules/shipping-company/shipping-company.schema.ts";
import { ageFromBirthDate } from "../src/utils/validation.ts";

describe("driverProfileBody", () => {
  it("accepts name, birthDate (date or null), or both", () => {
    assert.deepEqual(driverProfileBody.parse({ name: "أحمد محمد" }), { name: "أحمد محمد" });
    assert.deepEqual(driverProfileBody.parse({ birthDate: "1998-05-14" }), {
      birthDate: "1998-05-14",
    });
    assert.deepEqual(driverProfileBody.parse({ birthDate: null }), { birthDate: null });
    assert.deepEqual(driverProfileBody.parse({ name: "أحمد محمد", birthDate: "1998-05-14" }), {
      name: "أحمد محمد",
      birthDate: "1998-05-14",
    });
  });

  it("rejects empty body", () => {
    const result = driverProfileBody.safeParse({});
    assert.equal(result.success, false);
  });

  it("rejects age and shipping-company-controlled fields (strict)", () => {
    assert.equal(driverProfileBody.safeParse({ age: 25 }).success, false);
    assert.equal(driverProfileBody.safeParse({ phone: "01012345678" }).success, false);
    assert.equal(driverProfileBody.safeParse({ vehicleType: "bicycle" }).success, false);
    assert.equal(driverProfileBody.safeParse({ isAvailable: false }).success, false);
  });

  it("rejects invalid name or birthDate outside allowed range", () => {
    assert.equal(driverProfileBody.safeParse({ name: "ا" }).success, false);
    assert.equal(driverProfileBody.safeParse({ birthDate: "2020-01-01" }).success, false);
    assert.equal(driverProfileBody.safeParse({ birthDate: "1920-01-01" }).success, false);
  });
});

describe("updateCompanyDriverBody", () => {
  it("accepts phone (including Arabic digits) alongside operational fields", () => {
    assert.deepEqual(updateCompanyDriverBody.parse({ phone: "01012345678" }), {
      phone: "01012345678",
    });
    assert.deepEqual(updateCompanyDriverBody.parse({ phone: "٠١٠١٢٣٤٥٦٧٨" }), {
      phone: "01012345678",
    });
    assert.deepEqual(
      updateCompanyDriverBody.parse({
        phone: "01112345678",
        isActive: true,
        isAvailable: false,
        vehicleType: "bicycle",
      }),
      {
        phone: "01112345678",
        isActive: true,
        isAvailable: false,
        vehicleType: "bicycle",
      },
    );
  });

  it("rejects empty body and invalid phone numbers", () => {
    assert.equal(updateCompanyDriverBody.safeParse({}).success, false);
    assert.equal(updateCompanyDriverBody.safeParse({ phone: "01912345678" }).success, false);
    assert.equal(updateCompanyDriverBody.safeParse({ phone: "12345" }).success, false);
  });
});

describe("ageFromBirthDate", () => {
  it("computes integer age from birthDate without storing it", () => {
    const birthDate = "1998-05-14";
    const expected = Temporal.Now.plainDateISO("Africa/Cairo").since(
      Temporal.PlainDate.from(birthDate),
      { largestUnit: "years" },
    ).years;
    assert.equal(ageFromBirthDate(birthDate), expected);
    assert.equal(Number.isInteger(ageFromBirthDate(birthDate)), true);
  });
});
