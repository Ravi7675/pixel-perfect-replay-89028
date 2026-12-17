import { useEffect, useRef } from "react";
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";
import { divIcon, type LatLngTuple, type Marker as LeafletMarker } from "leaflet";
import "leaflet/dist/leaflet.css";
import type { MapPoint } from "@/lib/riderTracking";

const kitchenIcon = divIcon({ html: '<span aria-hidden="true">🍲</span>', className: "map-point-marker", iconSize: [42, 42], iconAnchor: [21, 21] });
const doorstepIcon = divIcon({ html: '<span aria-hidden="true">📍</span>', className: "map-point-marker", iconSize: [42, 42], iconAnchor: [21, 21] });
const riderIcon = divIcon({ html: '<span data-testid="rider-scooter-marker" aria-hidden="true">🛵</span>', className: "rider-map-marker", iconSize: [46, 46], iconAnchor: [23, 23] });

function latLng(point: MapPoint): LatLngTuple {
  return [point.lat, point.lng];
}

function FitRoute({ kitchen, doorstep }: { kitchen: MapPoint; doorstep: MapPoint }) {
  const map = useMap();
  useEffect(() => {
    map.fitBounds([latLng(kitchen), latLng(doorstep)], { padding: [36, 36], maxZoom: 15 });
  }, [doorstep.lat, doorstep.lng, kitchen.lat, kitchen.lng, map]);
  return null;
}

function AnimatedRiderMarker({ point }: { point: MapPoint }) {
  const marker = useRef<LeafletMarker | null>(null);
  const current = useRef(point);

  useEffect(() => {
    if (!marker.current) return;
    const from = current.current;
    if (from.lat === point.lat && from.lng === point.lng) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      current.current = point;
      marker.current.setLatLng(latLng(point));
      return;
    }

    const startedAt = performance.now();
    let frame = 0;
    const move = (time: number) => {
      const progress = Math.min(1, (time - startedAt) / 850);
      const eased = 1 - (1 - progress) ** 3;
      const next = {
        lat: from.lat + (point.lat - from.lat) * eased,
        lng: from.lng + (point.lng - from.lng) * eased,
      };
      current.current = next;
      marker.current?.setLatLng(latLng(next));
      if (progress < 1) frame = requestAnimationFrame(move);
    };
    frame = requestAnimationFrame(move);
    return () => cancelAnimationFrame(frame);
  }, [point.lat, point.lng]);

  return (
    <Marker ref={marker} position={latLng(current.current)} icon={riderIcon} title="Rider live GPS" zIndexOffset={1000}>
      <Tooltip direction="top" offset={[0, -20]}>Rider · live GPS</Tooltip>
    </Marker>
  );
}

export default function LiveRiderMap({
  orderId,
  kitchenName,
  deliveryAddress,
  kitchen,
  doorstep,
  rider,
}: {
  orderId: string;
  kitchenName: string;
  deliveryAddress: string;
  kitchen: MapPoint;
  doorstep: MapPoint;
  rider: MapPoint | null;
}) {
  return (
    <div role="region" aria-label={`Live rider map for order ${orderId.slice(0, 8).toUpperCase()}`} className="relative isolate overflow-hidden rounded-xl border" data-testid="rider-map">
      <MapContainer center={latLng(kitchen)} zoom={13} scrollWheelZoom touchZoom doubleClickZoom zoomControl className="h-80 w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitRoute kitchen={kitchen} doorstep={doorstep} />
        <Polyline positions={[latLng(kitchen), latLng(doorstep)]} pathOptions={{ color: "var(--primary)", weight: 4, opacity: 0.75, dashArray: "7 9" }} />
        <Marker position={latLng(kitchen)} icon={kitchenIcon} title={`Kitchen: ${kitchenName}`}>
          <Tooltip direction="top" offset={[0, -18]}>{kitchenName}</Tooltip>
        </Marker>
        <Marker position={latLng(doorstep)} icon={doorstepIcon} title={`Customer doorstep: ${deliveryAddress}`}>
          <Tooltip direction="top" offset={[0, -18]}>Customer doorstep</Tooltip>
        </Marker>
        {rider && <AnimatedRiderMarker point={rider} />}
      </MapContainer>
    </div>
  );
}
