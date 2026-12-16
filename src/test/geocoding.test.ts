import { describe, expect, it } from "vitest";
import { locationLookupSchema, mapParameters, mapResultSchema } from "@/lib/geocoding";

describe("map lookup boundaries", () => {
  it("uses reverse coordinates and explicit India-only town searches", () => {
    const reverse = mapParameters({ mode: "reverse", latitude: 12.9, longitude: 77.7 });
    expect(reverse.get("lat")).toBe("12.9");
    expect(reverse.get("lon")).toBe("77.7");
    expect(mapParameters({ mode: "search", query: "Channapatna" }).get("countrycodes")).toBe("in");
  });
  it("rejects invalid coordinates and unbounded search input", () => {
    expect(locationLookupSchema.safeParse({ mode: "reverse", latitude: 91, longitude: 0 }).success).toBe(false);
    expect(locationLookupSchema.safeParse({ mode: "search", query: "a".repeat(121) }).success).toBe(false);
  });
  it("validates and converts upstream coordinates", () => {
    expect(mapResultSchema.parse({ lat: "12.9", lon: "77.7", display_name: "Test Layout", address: { city: "Bengaluru" } }).lat).toBe(12.9);
    expect(mapResultSchema.safeParse({ lat: "garbage", lon: "77.7", display_name: "Test", address: {} }).success).toBe(false);
  });
});