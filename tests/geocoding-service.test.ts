import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import {
  clearGeocodingCache,
  reverseGeocode,
  type GeocodingConfig,
} from "../src/services/geocoding.service.ts";

function makeConfig(overrides: Partial<GeocodingConfig> = {}): GeocodingConfig {
  return {
    GEOCODING_PROVIDER: "auto",
    GOOGLE_MAPS_API_KEY: "test_google_maps_key",
    GEOCODING_BASE_URL: "https://nominatim.openstreetmap.org",
    GEOCODING_USER_AGENT: "EngZz-API/1.0 (info@engzz.site)",
    ...overrides,
  };
}

describe("geocoding service (Google Geocoding + Nominatim fallback)", () => {
  beforeEach(() => {
    clearGeocodingCache();
  });

  it("uses Google Geocoding in auto mode when key is set, strips Plus Codes, and caches result", async () => {
    const calledUrls: string[] = [];
    const fetchImpl: typeof fetch = async (input) => {
      calledUrls.push(String(input));
      return new Response(
        JSON.stringify({
          status: "OK",
          results: [
            {
              types: ["plus_code"],
              formatted_address: "38W3+2C2، نبروه، الدقهلية",
              address_components: [{ long_name: "نبروه", types: ["locality"] }],
            },
            {
              types: ["route"],
              formatted_address: "38W3+2C2، شارع الجمهورية، نبروه، محافظة الدقهلية، مصر",
              address_components: [
                { long_name: "شارع الجمهورية", types: ["route"] },
                { long_name: "نبروه", types: ["locality"] },
                { long_name: "مركز نبروه", types: ["administrative_area_level_2"] },
                { long_name: "محافظة الدقهلية", types: ["administrative_area_level_1"] },
              ],
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };

    const first = await reverseGeocode(31.095, 31.3035, {
      config: makeConfig(),
      fetchImpl,
      skipNominatimThrottle: true,
    });

    assert.deepEqual(first, {
      city: "نبروه",
      addressText: "شارع الجمهورية، نبروه، محافظة الدقهلية، مصر",
    });
    assert.equal(calledUrls.length, 1);
    const parsedUrl = new URL(calledUrls[0]);
    assert.equal(parsedUrl.origin, "https://maps.googleapis.com");
    assert.equal(parsedUrl.searchParams.get("latlng"), "31.095000,31.303500");
    assert.equal(parsedUrl.searchParams.get("language"), "ar");
    assert.equal(parsedUrl.searchParams.get("region"), "eg");
    assert.equal(parsedUrl.searchParams.get("key"), "test_google_maps_key");

    // Second call with same rounded coords hits cache.
    const second = await reverseGeocode(31.095, 31.3035, {
      config: makeConfig(),
      fetchImpl,
      skipNominatimThrottle: true,
    });
    assert.deepEqual(second, first);
    assert.equal(calledUrls.length, 1);
  });

  it("falls back to Nominatim in auto mode when Google fails or returns an error status", async () => {
    const calledHosts: string[] = [];
    const fetchImpl: typeof fetch = async (input) => {
      const url = new URL(String(input));
      calledHosts.push(url.hostname);
      if (url.hostname === "maps.googleapis.com") {
        return new Response(
          JSON.stringify({ status: "REQUEST_DENIED", error_message: "Billing disabled" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          display_name: "شارع البحر، نبروه، الدقهلية",
          address: { town: "نبروه", road: "شارع البحر" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };

    const result = await reverseGeocode(31.096, 31.304, {
      config: makeConfig(),
      fetchImpl,
      skipNominatimThrottle: true,
    });

    assert.deepEqual(calledHosts, ["maps.googleapis.com", "nominatim.openstreetmap.org"]);
    assert.deepEqual(result, {
      city: "نبروه",
      addressText: "شارع البحر، نبروه، الدقهلية",
    });
  });

  it("uses Nominatim directly in auto mode when GOOGLE_MAPS_API_KEY is empty", async () => {
    const calledHosts: string[] = [];
    const fetchImpl: typeof fetch = async (input) => {
      calledHosts.push(new URL(String(input)).hostname);
      return new Response(
        JSON.stringify({
          display_name: "نشا، مركز نبروه، الدقهلية",
          address: { village: "نشا" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };

    const result = await reverseGeocode(31.119, 31.298, {
      config: makeConfig({ GOOGLE_MAPS_API_KEY: "" }),
      fetchImpl,
      skipNominatimThrottle: true,
    });

    assert.deepEqual(calledHosts, ["nominatim.openstreetmap.org"]);
    assert.deepEqual(result, {
      city: "نشا",
      addressText: "نشا، مركز نبروه، الدقهلية",
    });
  });

  it("respects explicit google and nominatim provider modes", async () => {
    const calledHosts: string[] = [];
    const fetchImpl: typeof fetch = async (input) => {
      calledHosts.push(new URL(String(input)).hostname);
      return new Response(
        JSON.stringify({ status: "ZERO_RESULTS", results: [] }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };

    const googleOnly = await reverseGeocode(31.097, 31.305, {
      config: makeConfig({ GEOCODING_PROVIDER: "google" }),
      fetchImpl,
      skipNominatimThrottle: true,
    });
    assert.equal(googleOnly, null);
    assert.deepEqual(calledHosts, ["maps.googleapis.com"]);

    calledHosts.length = 0;
    const nominatimOnly = await reverseGeocode(31.098, 31.306, {
      config: makeConfig({ GEOCODING_PROVIDER: "nominatim" }),
      fetchImpl: async (input) => {
        calledHosts.push(new URL(String(input)).hostname);
        return new Response(
          JSON.stringify({ display_name: "نبروه", address: { city: "نبروه" } }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      },
      skipNominatimThrottle: true,
    });
    assert.deepEqual(calledHosts, ["nominatim.openstreetmap.org"]);
    assert.deepEqual(nominatimOnly, { city: "نبروه", addressText: "نبروه" });
  });
});
