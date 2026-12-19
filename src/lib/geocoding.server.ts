import { z } from "zod";
import { mapParameters, mapResultSchema, type MapResult, type locationLookupSchema } from "./geocoding";

const NOMINATIM_BASE = ["https:/", "nominatim.openstreetmap.org"].join("/");
const BDC_BASE = ["https:/", "api.bigdatacloud.net", "data", "reverse-geocode-client"].join("/");

async function reverseWithBigDataCloud(latitude: number, longitude: number): Promise<MapResult[]> {
  const url = `${BDC_BASE}?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}&localityLanguage=en`;
  const response = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(6000) });
  if (!response.ok) return [];
  const data = (await response.json()) as {
    locality?: string;
    city?: string;
    principalSubdivision?: string;
    postcode?: string;
    localityInfo?: { administrative?: Array<{ name?: string; order?: number }> };
  };
  const locality = data.locality || "";
  const city = data.city || "Bengaluru";
  const displayName = [locality, city, data.principalSubdivision, data.postcode].filter(Boolean).join(", ");
  return [
    {
      lat: latitude,
      lon: longitude,
      display_name: displayName || `${latitude}, ${longitude}`,
      address: {
        neighbourhood: locality || undefined,
        suburb: locality || undefined,
        city,
        postcode: data.postcode || undefined,
      },
    },
  ];
}

export async function lookupMap(input: z.output<typeof locationLookupSchema>): Promise<{ results: MapResult[]; error: string | null }> {
  if (input.mode === "reverse") {
    try {
      const bdcResults = await reverseWithBigDataCloud(input.latitude, input.longitude);
      if (bdcResults.length > 0) return { results: bdcResults, error: null };
    } catch {
      /* fall through to Nominatim */
    }
  }

  try {
    const params = mapParameters(input);
    const base = process.env["NOMINATIM_BASE_URL"] || NOMINATIM_BASE;
    const url = `${base.replace(/\/$/, "")}/${input.mode}?${params}`;
    const response = await fetch(url, {
      headers: {
        "User-Agent": "TiffinBlend/1.0 (https://tiffinblend.com)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      return { results: [], error: "Could not find your location right now. Please try again or select an area." };
    }
    const raw: unknown = await response.json();
    const results = z.array(mapResultSchema).parse(input.mode === "reverse" ? [raw] : raw);
    return { results, error: null };
  } catch {
    return { results: [], error: "Could not find your location right now. Please try again or select an area." };
  }
}
