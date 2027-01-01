import { env } from "../config/env.ts";

export interface ReverseGeocodeResult {
  city: string | null;
  addressText: string | null;
}

export type GeocodingProvider = "auto" | "google" | "nominatim";

export interface GeocodingConfig {
  GEOCODING_PROVIDER: GeocodingProvider;
  GOOGLE_MAPS_API_KEY: string;
  GEOCODING_BASE_URL: string;
  GEOCODING_USER_AGENT: string;
}

export interface ReverseGeocodeDeps {
  config?: GeocodingConfig;
  fetchImpl?: typeof fetch;
  /** Skips the Nominatim 1 req/sec throttle when running unit tests. */
  skipNominatimThrottle?: boolean;
}

interface NominatimAddress {
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  hamlet?: string;
  suburb?: string;
  neighbourhood?: string;
  county?: string;
  state?: string;
  region?: string;
  road?: string;
}

interface NominatimReverseResponse {
  display_name?: string;
  address?: NominatimAddress;
  error?: string;
}

interface GoogleAddressComponent {
  long_name?: string;
  short_name?: string;
  types?: string[];
}

interface GoogleGeocodeResult {
  formatted_address?: string;
  address_components?: GoogleAddressComponent[];
  types?: string[];
}

interface GoogleGeocodeResponse {
  status?: string;
  results?: GoogleGeocodeResult[];
  error_message?: string;
}

const GOOGLE_GEOCODE_ENDPOINT = "https://maps.googleapis.com/maps/api/geocode/json";
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX_ENTRIES = 500;
/** Nominatim's usage policy allows at most one request per second from a single application. */
const MIN_REQUEST_INTERVAL_MS = 1100;
/** Matches leading Google Plus Codes like "479X+J5P، " or "479X+J5P, ". */
const LEADING_PLUS_CODE_RE = /^[A-Z0-9]{4,8}\+[A-Z0-9]{2,3}[،,\s]+/i;

const GOOGLE_CITY_TYPE_PRIORITY = [
  "locality",
  "administrative_area_level_2",
  "sublocality_level_1",
  "sublocality",
  "neighborhood",
  "administrative_area_level_3",
  "administrative_area_level_1",
] as const;

const cache = new Map<string, { value: ReverseGeocodeResult; expiresAt: number }>();
let lastNominatimRequestAt = 0;

export function clearGeocodingCache(): void {
  cache.clear();
  lastNominatimRequestAt = 0;
}

function firstNonEmpty(...values: (string | undefined)[]): string | null {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) {
      return trimmed;
    }
  }
  return null;
}

function stripLeadingPlusCode(text: string): string {
  return text.replace(LEADING_PLUS_CODE_RE, "").trim();
}

function findGoogleComponent(
  results: GoogleGeocodeResult[],
  types: readonly string[],
): string | null {
  for (const wantedType of types) {
    for (const item of results) {
      for (const comp of item.address_components ?? []) {
        if (comp.types?.includes(wantedType) && comp.long_name?.trim()) {
          return comp.long_name.trim();
        }
      }
    }
  }
  return null;
}

function parseGoogleGeocodeResponse(data: GoogleGeocodeResponse): ReverseGeocodeResult | null {
  if (data.status !== "OK" || !data.results || data.results.length === 0) {
    return null;
  }

  const preferred =
    data.results.find(
      (r) => !r.types?.includes("plus_code") && Boolean(r.formatted_address?.trim()),
    ) ?? data.results[0];

  const city = findGoogleComponent(data.results, GOOGLE_CITY_TYPE_PRIORITY);
  const cleanedFormatted = preferred.formatted_address
    ? stripLeadingPlusCode(preferred.formatted_address)
    : "";

  const route = findGoogleComponent([preferred], ["route"]);
  const area = findGoogleComponent([preferred], ["neighborhood", "sublocality", "sublocality_level_1"]);
  const governorate = findGoogleComponent(data.results, ["administrative_area_level_1"]);

  const addressText = (
    firstNonEmpty(
      cleanedFormatted,
      [route, area, city, governorate].filter(Boolean).join("، "),
    ) ?? ""
  ).slice(0, 255);

  if (!city && !addressText) {
    return null;
  }

  return {
    city,
    addressText: addressText || null,
  };
}

async function reverseGeocodeWithGoogle(
  lat: number,
  lng: number,
  apiKey: string,
  fetchImpl: typeof fetch,
): Promise<ReverseGeocodeResult | null> {
  try {
    const url = new URL(GOOGLE_GEOCODE_ENDPOINT);
    url.searchParams.set("latlng", `${lat.toFixed(6)},${lng.toFixed(6)}`);
    url.searchParams.set("language", "ar");
    url.searchParams.set("region", "eg");
    url.searchParams.set("key", apiKey);

    const response = await fetchImpl(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as GoogleGeocodeResponse;
    return parseGoogleGeocodeResponse(data);
  } catch {
    return null;
  }
}

async function reverseGeocodeWithNominatim(
  lat: number,
  lng: number,
  config: Pick<GeocodingConfig, "GEOCODING_BASE_URL" | "GEOCODING_USER_AGENT">,
  fetchImpl: typeof fetch,
  skipThrottle: boolean,
): Promise<ReverseGeocodeResult | null> {
  if (!skipThrottle) {
    const waitMs = MIN_REQUEST_INTERVAL_MS - (Date.now() - lastNominatimRequestAt);
    if (waitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
    lastNominatimRequestAt = Date.now();
  }

  try {
    const url = new URL("/reverse", config.GEOCODING_BASE_URL);
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("lat", lat.toFixed(6));
    url.searchParams.set("lon", lng.toFixed(6));
    url.searchParams.set("zoom", "18");
    url.searchParams.set("addressdetails", "1");
    url.searchParams.set("accept-language", "ar");

    const response = await fetchImpl(url, {
      headers: {
        "User-Agent": config.GEOCODING_USER_AGENT,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as NominatimReverseResponse;
    if (data.error || !data.address) {
      return null;
    }

    const address = data.address;
    const city = firstNonEmpty(
      address.city,
      address.town,
      address.village,
      address.municipality,
      address.hamlet,
      address.suburb,
      address.county,
    );
    const addressText = (
      firstNonEmpty(data.display_name) ??
      firstNonEmpty(
        [address.road, address.neighbourhood, address.suburb, city, address.state]
          .filter(Boolean)
          .join(", "),
      ) ??
      ""
    ).slice(0, 255);

    return {
      city,
      addressText: addressText || null,
    };
  } catch {
    return null;
  }
}

function storeCachedResult(cacheKey: string, value: ReverseGeocodeResult): void {
  if (cache.size >= CACHE_MAX_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      cache.delete(oldestKey);
    }
  }
  cache.set(cacheKey, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

/**
 * Turns device coordinates into city and address text.
 * Uses Google Geocoding API when configured (`auto` or `google`), and falls back automatically
 * to OpenStreetMap Nominatim in `auto` mode when the key is missing or Google fails.
 * Returns null when geocoding fails so the form stays manual.
 */
export async function reverseGeocode(
  lat: number,
  lng: number,
  deps: ReverseGeocodeDeps = {},
): Promise<ReverseGeocodeResult | null> {
  const config: GeocodingConfig = deps.config ?? env;
  const fetchImpl = deps.fetchImpl ?? fetch;
  const skipThrottle = deps.skipNominatimThrottle ?? false;

  const cacheKey = `${config.GEOCODING_PROVIDER}:${lat.toFixed(4)},${lng.toFixed(4)}`;
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const googleKey = config.GOOGLE_MAPS_API_KEY.trim();
  let value: ReverseGeocodeResult | null = null;

  if (config.GEOCODING_PROVIDER === "google") {
    if (googleKey) {
      value = await reverseGeocodeWithGoogle(lat, lng, googleKey, fetchImpl);
    }
  } else if (config.GEOCODING_PROVIDER === "nominatim") {
    value = await reverseGeocodeWithNominatim(lat, lng, config, fetchImpl, skipThrottle);
  } else {
    // "auto": prefer Google Geocoding when API key is configured, fall back to Nominatim.
    if (googleKey) {
      value = await reverseGeocodeWithGoogle(lat, lng, googleKey, fetchImpl);
    }
    if (!value) {
      value = await reverseGeocodeWithNominatim(lat, lng, config, fetchImpl, skipThrottle);
    }
  }

  if (value) {
    storeCachedResult(cacheKey, value);
  }
  return value;
}
