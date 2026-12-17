import { AREAS } from "@/lib/constants";
import { DEFAULT_AREA } from "@/lib/customerLocation";

export const RIDER_UPDATE_INTERVAL_MS = 10_000;
export const RIDER_FIX_MAX_AGE_MS = 30_000;

export type MapPoint = { lat: number; lng: number };

const AREA_POINTS: Record<(typeof AREAS)[number], MapPoint> = {
  Whitefield: { lat: 12.9698, lng: 77.75 },
  Marathahalli: { lat: 12.9592, lng: 77.6974 },
  Brookefield: { lat: 12.9657, lng: 77.7195 },
  ITPL: { lat: 12.9699, lng: 77.7499 },
  Bellandur: { lat: 12.926, lng: 77.6762 },
  Koramangala: { lat: 12.9352, lng: 77.6245 },
  Indiranagar: { lat: 12.9719, lng: 77.6412 },
  "HSR Layout": { lat: 12.9116, lng: 77.6389 },
};

function isKnownArea(area: string): area is (typeof AREAS)[number] {
  return (AREAS as readonly string[]).includes(area);
}

export function pointForArea(area: string): MapPoint {
  return isKnownArea(area) ? AREA_POINTS[area] : AREA_POINTS[DEFAULT_AREA];
}

export function pointForDeliveryAddress(address: string): MapPoint {
  const normalized = address.toLocaleLowerCase("en-IN");
  const area = AREAS.find((candidate) => normalized.includes(candidate.toLocaleLowerCase("en-IN")));
  return pointForArea(area ?? DEFAULT_AREA);
}

export function directRoutePoints(kitchenArea: string, deliveryAddress: string) {
  return {
    kitchen: pointForArea(kitchenArea),
    doorstep: pointForDeliveryAddress(deliveryAddress),
  };
}

export function riderPoint(latitude: number | null, longitude: number | null): MapPoint | null {
  if (
    latitude === null ||
    longitude === null ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }
  return { lat: latitude, lng: longitude };
}

export function deliveryStageMessage(status: string, area: string) {
  if (status === "Placed" || status === "Preparing") {
    return `Freshly preparing in ${area} • Live rider map activates once picked up`;
  }
  if (status === "Out for Delivery") {
    return "🛵 Rider is on the way — live Bengaluru traffic may vary";
  }
  return null;
}
