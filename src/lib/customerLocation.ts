import { AREAS } from "@/lib/constants";
import type { MapResult } from "@/lib/geocoding";

export const AREA_STORAGE_KEY = "tiffinblend-area";
export const DEFAULT_AREA = "Marathahalli";

export const LOCATION_AREAS = ["Marathahalli", "Whitefield", "Koramangala", "Indiranagar", "HSR Layout"] as const;

const COORDINATES: Record<(typeof LOCATION_AREAS)[number], { latitude: number; longitude: number }> = {
  Marathahalli: { latitude: 12.9592, longitude: 77.6974 },
  Whitefield: { latitude: 12.9698, longitude: 77.75 },
  Koramangala: { latitude: 12.9352, longitude: 77.6245 },
  Indiranagar: { latitude: 12.9719, longitude: 77.6412 },
  "HSR Layout": { latitude: 12.9116, longitude: 77.6389 },
};

function isArea(value: string): value is (typeof AREAS)[number] {
  return (AREAS as readonly string[]).includes(value);
}

export function savedArea(value: string | null) {
  return value && isArea(value) ? value : null;
}

function distanceSquared(latitude: number, longitude: number, area: (typeof LOCATION_AREAS)[number]) {
  const point = COORDINATES[area];
  const latitudeDistance = latitude - point.latitude;
  const longitudeDistance = (longitude - point.longitude) * Math.cos((latitude * Math.PI) / 180);
  return latitudeDistance ** 2 + longitudeDistance ** 2;
}

export function insideBengaluru(latitude: number, longitude: number) {
  return latitude >= 12.7 && latitude <= 13.25 && longitude >= 77.35 && longitude <= 77.85;
}

export function areaFromCoordinates(latitude: number, longitude: number, activeAreas: readonly string[] = LOCATION_AREAS) {
  if (!insideBengaluru(latitude, longitude)) return DEFAULT_AREA;
  const hubs = LOCATION_AREAS.filter((hub) => activeAreas.includes(hub));
  const first = hubs[0];
  if (!first) return DEFAULT_AREA;

  return hubs.reduce<(typeof LOCATION_AREAS)[number]>(
    (closest, area) =>
      distanceSquared(latitude, longitude, area) < distanceSquared(latitude, longitude, closest) ? area : closest,
    first,
  );
}

export type CustomerPlace = {
  locality: string;
  sublocality?: string;
  town: string;
  hub: string;
  outside: boolean;
  address: string;
};

export function manualPlace(locality: string, town: string): CustomerPlace {
  const cleanLocality = locality.trim().slice(0, 120);
  const cleanTown = town.trim().slice(0, 120) || "Bengaluru";
  const outside = !/^(bengaluru|bangalore)$/i.test(cleanTown);
  const hub = !outside && isArea(cleanLocality) ? cleanLocality : DEFAULT_AREA;
  return { locality: cleanLocality, town: cleanTown, hub, outside, address: [cleanLocality, cleanTown].filter(Boolean).join(", ") };
}

export function locationLabel(place: CustomerPlace) {
  return [...new Set([place.locality, place.outside ? place.town : place.sublocality || place.town].filter(Boolean))].join(", ");
}

export type GeocodedAddress = MapResult["address"];

export function placeFromGeocode(address: GeocodedAddress, latitude: number, longitude: number, activeAreas: readonly string[] = LOCATION_AREAS): CustomerPlace {
  const town = address.town || address.village || address.city || address.municipality || (insideBengaluru(latitude, longitude) ? "Bengaluru" : "your area");
  const locality = address.neighbourhood || address.suburb || address.quarter || town;
  const outside = !insideBengaluru(latitude, longitude) || !/^(bengaluru|bangalore)$/i.test(town);
  const hub = outside ? DEFAULT_AREA : areaFromCoordinates(latitude, longitude, activeAreas);
  const sublocality = address.suburb && address.suburb !== locality && address.suburb !== town ? address.suburb : null;
  return { locality, ...(sublocality ? { sublocality } : {}), town, hub, outside, address: [...new Set([address.road, locality, sublocality, town, address.postcode].filter(Boolean))].join(", ") };
}
