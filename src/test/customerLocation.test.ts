import { describe, expect, it } from "vitest";
import { areaFromCoordinates, DEFAULT_AREA, savedArea } from "@/lib/customerLocation";

describe("customer location", () => {
  it.each([
    ["Marathahalli", 12.9592, 77.6974],
    ["Whitefield", 12.9698, 77.75],
    ["Koramangala", 12.9352, 77.6245],
    ["Indiranagar", 12.9719, 77.6412],
    ["HSR Layout", 12.9116, 77.6389],
  ])("selects %s at its neighborhood coordinates", (area, latitude, longitude) => {
    expect(areaFromCoordinates(latitude, longitude)).toBe(area);
  });

  it("defaults to Marathahalli outside Bengaluru", () => {
    expect(areaFromCoordinates(13.0827, 80.2707)).toBe(DEFAULT_AREA);
  });

  it("accepts only saved areas supported by the location selector", () => {
    expect(savedArea("Whitefield")).toBe("Whitefield");
    expect(savedArea("Chennai")).toBeNull();
    expect(savedArea(null)).toBeNull();
  });
});
