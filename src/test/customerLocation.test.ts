import { describe, expect, it } from "vitest";
import { areaFromCoordinates, DEFAULT_AREA, savedArea, placeFromGeocode, locationLabel } from "@/lib/customerLocation";
import { mapResultSchema } from "@/lib/geocoding";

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
    expect(locationLabel(place)).toBe("AECS Layout, Brookefield");
    expect(place.hub).toBe("Marathahalli");
    expect(place.outside).toBe(false);
    expect(place.address).toBe("1st Main Road, AECS Layout, Brookefield, Bengaluru");
  });

  it("shows the returned layout and parent locality without substituting the kitchen hub", () => {
    const place = placeFromGeocode({ neighbourhood: "AECS Layout", suburb: "Marathahalli", city: "Bengaluru" }, 12.9592, 77.6974, ["Whitefield"]);
    expect(locationLabel(place)).toBe("AECS Layout, Marathahalli");
    expect(place.hub).toBe("Whitefield");
    expect(place.outside).toBe(false);
  });

  it("keeps a small town name even when a broader city is returned", () => {
    const place = placeFromGeocode({ neighbourhood: "Gandhi Nagar", suburb: "Ward 1", town: "Channapatna", city: "Ramanagara" }, 12.65, 77.2);
    expect(locationLabel(place)).toBe("Gandhi Nagar, Channapatna");
    expect(place.town).toBe("Channapatna");
    expect(place.hub).toBe("Marathahalli");
    expect(place.outside).toBe(true);
  });

  it("skips inactive service hubs", () => {
    expect(areaFromCoordinates(12.9592, 77.6974, ["Whitefield", "Koramangala"])).toBe("Whitefield");
  });

  it("accepts parsed map addresses with explicitly undefined optional fields", () => {
    const result = mapResultSchema.parse({
      lat: "12.9592", lon: "77.6974", display_name: "Brookefield, Bengaluru",
      address: { neighbourhood: undefined, suburb: "Brookefield", city: "Bengaluru", road: undefined },
    });
    const place = placeFromGeocode(result.address, result.lat, result.lon);
    expect(locationLabel(place)).toBe("Brookefield, Bengaluru");
    expect(place.address).toBe("Brookefield, Bengaluru");
    expect(place.hub).toBe("Marathahalli");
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
