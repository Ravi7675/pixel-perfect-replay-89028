import { describe, expect, it } from "vitest";
import { deliveryStageMessage, directRoutePoints, pointForArea, riderPoint } from "@/lib/riderTracking";

describe("honest rider stage messaging", () => {
  it("uses the requested preparation text for Placed and Preparing", () => {
    expect(deliveryStageMessage("Placed", "Whitefield")).toBe("Freshly preparing in Whitefield • Live rider map activates once picked up");
    expect(deliveryStageMessage("Preparing", "Marathahalli")).toBe("Freshly preparing in Marathahalli • Live rider map activates once picked up");
  });

  it("uses live traffic wording after pickup and no fixed arrival timer", () => {
    expect(deliveryStageMessage("Out for Delivery", "ITPL")).toBe("🛵 Rider is on the way — live Bengaluru traffic may vary");
    expect(deliveryStageMessage("Delivered", "ITPL")).toBeNull();
  });
});

describe("keyless rider map points", () => {
  it("supports every active Bengaluru kitchen area", () => {
    expect(pointForArea("ITPL")).toEqual({ lat: 12.9699, lng: 77.7499 });
    expect(pointForArea("Bellandur")).toEqual({ lat: 12.926, lng: 77.6762 });
  });

  it("finds the doorstep service area without uploading a private address", () => {
    const route = directRoutePoints("Whitefield", "Home: Sunrise PG, Brookefield, Bengaluru");
    expect(route.kitchen).toEqual(pointForArea("Whitefield"));
    expect(route.doorstep).toEqual(pointForArea("Brookefield"));
  });

  it("uses the default area for an unknown address and rejects invalid rider GPS", () => {
    expect(directRoutePoints("Unknown", "Outside service area").doorstep).toEqual(pointForArea("Marathahalli"));
    expect(riderPoint(null, 77.7)).toBeNull();
    expect(riderPoint(100, 77.7)).toBeNull();
    expect(riderPoint(12.96, 77.7)).toEqual({ lat: 12.96, lng: 77.7 });
  });
});
