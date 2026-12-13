import { AREAS } from "@/lib/constants";

export const AREA_STORAGE_KEY = "tiffinblend-area";
export const DEFAULT_AREA = "Marathahalli";

const LOCATION_AREAS = ["Marathahalli", "Whitefield", "Koramangala", "Indiranagar", "HSR Layout"] as const;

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

export function areaFromCoordinates(latitude: number, longitude: number) {
  const insideBengaluru = latitude >= 12.7 && latitude <= 13.25 && longitude >= 77.35 && longitude <= 77.85;
  if (!insideBengaluru) return DEFAULT_AREA;

  return LOCATION_AREAS.reduce<(typeof LOCATION_AREAS)[number]>(
    (closest, area) =>
      distanceSquared(latitude, longitude, area) < distanceSquared(latitude, longitude, closest) ? area : closest,
    DEFAULT_AREA,
  );
}
