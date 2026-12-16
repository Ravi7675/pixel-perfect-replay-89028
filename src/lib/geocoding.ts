import { z } from "zod";

const addressSchema = z.object({
  neighbourhood: z.string().optional(), suburb: z.string().optional(), quarter: z.string().optional(),
  city: z.string().optional(), town: z.string().optional(), village: z.string().optional(),
  municipality: z.string().optional(), road: z.string().optional(), postcode: z.string().optional(),
});
export const mapResultSchema = z.object({
  lat: z.string().transform(Number).pipe(z.number().finite().min(-90).max(90)),
  lon: z.string().transform(Number).pipe(z.number().finite().min(-180).max(180)),
  display_name: z.string().max(2000), address: addressSchema,
});
export type MapResult = z.output<typeof mapResultSchema>;
export const locationLookupSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("reverse"), latitude: z.number().finite().min(-90).max(90), longitude: z.number().finite().min(-180).max(180) }),
  z.object({ mode: z.literal("search"), query: z.string().trim().min(3).max(120) }),
]);

export function mapParameters(input: z.output<typeof locationLookupSchema>) {
  const params = new URLSearchParams({ format: "json", addressdetails: "1", "accept-language": "en" });
  if (input.mode === "reverse") {
    params.set("lat", String(input.latitude)); params.set("lon", String(input.longitude)); params.set("zoom", "18");
  } else {
    params.set("q", input.query); params.set("countrycodes", "in"); params.set("limit", "5");
  }
  return params;
}