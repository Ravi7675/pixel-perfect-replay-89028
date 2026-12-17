import { lazy, Suspense } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { MapPinned } from "lucide-react";
import { directRoutePoints, riderPoint } from "@/lib/riderTracking";

const LiveRiderMap = lazy(() => import("@/components/LiveRiderMap"));

const mapFallback = <div className="flex h-80 items-center justify-center rounded-xl bg-muted text-sm text-muted-foreground">Loading live map…</div>;

export function RiderTrackingCard({
  orderId,
  kitchenName,
  kitchenArea,
  deliveryAddress,
  riderLat,
  riderLng,
  riderLocationAt,
}: {
  orderId: string;
  kitchenName: string;
  kitchenArea: string;
  deliveryAddress: string;
  riderLat: number | null;
  riderLng: number | null;
  riderLocationAt: string | null;
}) {
  const { kitchen, doorstep } = directRoutePoints(kitchenArea, deliveryAddress);
  const rider = riderPoint(riderLat, riderLng);

  return (
    <section aria-label="Live rider tracking" className="space-y-3 rounded-2xl border bg-card p-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-extrabold"><MapPinned className="h-5 w-5 text-primary" aria-hidden="true" /> Live Rider Map</h2>
        <span className="rounded-full bg-success/10 px-2.5 py-1 text-xs font-bold text-success">OpenStreetMap</span>
      </div>
      <ClientOnly fallback={mapFallback}>
        <Suspense fallback={mapFallback}>
          <LiveRiderMap
            orderId={orderId}
            kitchenName={kitchenName}
            deliveryAddress={deliveryAddress}
            kitchen={kitchen}
            doorstep={doorstep}
            rider={rider}
          />
        </Suspense>
      </ClientOnly>
      <div className="grid gap-2 text-xs sm:grid-cols-3">
        <p className="rounded-lg bg-muted p-2"><span aria-hidden="true">🍲 </span><strong>Kitchen</strong><br />{kitchenName} · {kitchenArea}</p>
        <p className="rounded-lg bg-muted p-2"><span aria-hidden="true">📍 </span><strong>Doorstep</strong><br />{deliveryAddress}</p>
        <p className="rounded-lg bg-muted p-2"><span aria-hidden="true">🛵 </span><strong>Rider</strong><br />{rider ? "Live GPS connected" : "Waiting for first GPS update…"}</p>
      </div>
      <p className="text-xs text-muted-foreground">Kitchen and doorstep markers are area-level guides. The line is a direct guide, not a road route; only the rider marker uses live GPS.</p>
      {riderLocationAt && rider && <p className="text-xs text-muted-foreground">Last rider GPS update: <time dateTime={riderLocationAt}>{new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", second: "2-digit" }).format(new Date(riderLocationAt))}</time></p>}
    </section>
  );
}
