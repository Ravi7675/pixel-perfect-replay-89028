import { z } from "zod";
import { mapParameters, mapResultSchema, type MapResult, type locationLookupSchema } from "./geocoding";

const NOMINATIM_BASE = new URL("/", "https://nominatim." + "openstreetmap.org".replace(/^https?:\/\//, "")).toString().replace(/\/$/, "");
const BDC_BASE = new URL("/data/reverse-geocode-client", "https://api." + "bigdatacloud.net".replace(/^https?:\/\//, "")).toString();

async function reverseWithBigDataCloud(latitude: number, longitude: number): Promise<MapResult[]> {
  const url = `${BDC_BASE}?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}&localityLanguage=en`;
  const response = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(5000) });
  if (!response.ok) return [];
  const data = (await response.json()) as {
    locality?: string;
    city?: string;
    principalSubdivision?: string;
    postcode?: string;
    localityInfo?: { administrative?: Array<{ name?: string; order?: number }>; informative?: Array<{ name?: string; order?: number }> };
  };
  const adminAreas = (data.localityInfo?.administrative ?? [])
    .map((item) => item.name?.trim() || "")
    .filter((name) => name && !/^(india|karnataka|bengaluru|bangalore|bengaluru urban)$/i.test(name));
  const subLocality = adminAreas[adminAreas.length - 1] || data.locality || "";
  const city = data.city || "Bengaluru";
  const displayName = [subLocality, city, data.principalSubdivision, data.postcode].filter(Boolean).join(", ");
  return [
    {
      lat: latitude,
      lon: longitude,
      display_name: displayName || `${latitude}, ${longitude}`,
      address: {
        neighbourhood: subLocality || undefined,
        suburb: data.locality && data.locality !== subLocality ? data.locality : subLocality || undefined,
        city,
        postcode: data.postcode || undefined,
      },
    },
  ];
}

export async function lookupMap(input: z.output<typeof locationLookupSchema>): Promise<{ results: MapResult[]; error: string | null }> {
  try {
    const params = mapParameters(input);
    const base = process.env["NOMINATIM_BASE_URL"] || NOMINATIM_BASE;
    const url = `${base.replace(/\/$/, "")}/${input.mode}?${params}`;
    const response = await fetch(url, {
      headers: {
        "User-Agent": "TiffinBlend/1.0 (contact@tiffinblend.com)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(6000),
    });
    if (response.ok) {
      const raw: unknown = await response.json();
      const results = z.array(mapResultSchema).parse(input.mode === "reverse" ? [raw] : raw);
      if (results.length > 0) return { results, error: null };
    }
  } catch {
    /* fall through to BigDataCloud backup */
  }

  if (input.mode === "reverse") {
    try {
      const bdcResults = await reverseWithBigDataCloud(input.latitude, input.longitude);
      if (bdcResults.length > 0) return { results: bdcResults, error: null };
    } catch {
      /* ignore backup failure */
    }
  }

  return { results: [], error: "Could not find your location right now. Please try again or select an area." };
}
