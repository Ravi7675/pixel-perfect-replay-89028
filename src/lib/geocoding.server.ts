import { z } from "zod";
import { mapParameters, mapResultSchema, type MapResult, type locationLookupSchema } from "./geocoding";

export async function lookupMap(input: z.output<typeof locationLookupSchema>): Promise<{ results: MapResult[]; error: string | null }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const params = mapParameters(input);
  const base = process.env["NOMINATIM_BASE_URL"] || "https://nominatim.openstreetmap.org";
  const url = `${base.replace(/\/$/, "")}/${input.mode}?${params}`;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(url));
  const key = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  const cached = await supabaseAdmin.from("geocoding_cache").select("response").eq("cache_key", key).gt("expires_at", new Date().toISOString()).maybeSingle();
  if (cached.error) return { results: [], error: "Location lookup is unavailable. Please choose an area or try again." };
  if (cached.data) {
    // The cache stores parsed numeric coordinates, not upstream string coordinates.
    const parsed = z.array(mapResultSchema.extend({ lat: z.number(), lon: z.number() })).safeParse(cached.data.response);
    if (parsed.success) return { results: parsed.data, error: null };
  }
  const { data: lease, error } = await supabaseAdmin.rpc("acquire_geocoding_lookup");
  if (error || !lease) return { results: [], error: "Location service is busy. Please try again in a moment." };
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "TiffinBlend/1.0 (https://pixel-perfect-replay-89028.lovable.app)", Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return { results: [], error: "Could not find your location right now. Please try again or select an area." };
    const raw: unknown = await response.json();
    const results = z.array(mapResultSchema).parse(input.mode === "reverse" ? [raw] : raw);
    await supabaseAdmin.rpc("cache_geocoding_result", { _key: key, _response: results });
    return { results, error: null };
  } catch {
    return { results: [], error: "Could not find your location right now. Please try again or select an area." };
  } finally {
    await supabaseAdmin.rpc("finish_geocoding_lookup", { _lease: lease });
  }
}