import { describe, expect, it } from "vitest";
import { areaFromCoordinates, DEFAULT_AREA, savedArea, placeFromGeocode, locationLabel } from "@/lib/customerLocation";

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

  it("shows the exact layout separately from its closest active kitchen hub", () => {
    const place = placeFromGeocode({ neighbourhood: "AECS Layout", suburb: "Brookefield", city: "Bengaluru", road: "1st Main Road" }, 12.9592, 77.6974);
    expect(locationLabel(place)).toBe("AECS Layout, Bengaluru");
    expect(place.hub).toBe("Marathahalli");
    expect(place.outside).toBe(false);
    expect(place.address).toBe("1st Main Road, AECS Layout, Bengaluru");
  });

  it("skips inactive service hubs", () => {
    expect(areaFromCoordinates(12.9592, 77.6974, ["Whitefield", "Koramangala"])).toBe("Whitefield");
  });

  it("preserves small towns and villages while browsing Marathahalli kitchens", () => {
    const town = placeFromGeocode({ town: "Channapatna", suburb: "Gandhi Nagar" }, 12.65, 77.2);
    expect(town.outside).toBe(true);
    expect(town.town).toBe("Channapatna");
    expect(town.hub).toBe(DEFAULT_AREA);
    expect(locationLabel(town)).toBe("Gandhi Nagar, Channapatna");
    expect(placeFromGeocode({ village: "Malur" }, 13.0, 78.0).town).toBe("Malur");
  });

  it("does not classify a nearby different town as Bengaluru", () => {
    expect(placeFromGeocode({ town: "Anekal" }, 12.71, 77.7).outside).toBe(true);
  });
});
