import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useState } from "react";
import { Phone, MapPin, Navigation } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useRoles } from "@/lib/auth";
import { inr } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
import { ScheduledBadge } from "@/components/ScheduledBadge";
import { GATE_DROP_NOTE } from "@/lib/orderPreferences";
import { useRiderLocationSharing } from "@/lib/useRiderLocationSharing";
import type { Tables } from "@/integrations/supabase/types";

type DeliveryOrder = Tables<"orders"> & { kitchens: { name: string; phone: string } | null };

function DeliveryOrderCard({ order, currentUserId, onDeliver }: { order: DeliveryOrder; currentUserId: string; onDeliver: (id: string) => void }) {
  const qc = useQueryClient();
  const [claiming, setClaiming] = useState(false);
  const claimedByMe = order.rider_id === currentUserId;
  const claimedByOther = order.rider_id !== null && !claimedByMe;
  const { sharing, error } = useRiderLocationSharing(order.id, order.status === "Out for Delivery" && claimedByMe);

  const claim = async () => {
    setClaiming(true);
    const { error: claimError } = await supabase.rpc("claim_rider_order", { _order_id: order.id });
    setClaiming(false);
    if (claimError) return void toast.error(claimError.message);
    toast.success("You are now the live rider for this order");
    await qc.invalidateQueries({ queryKey: ["delivery-orders"] });
  };

  return (
    <div className="space-y-2 rounded-2xl border bg-card p-4 text-sm">
      <div className="flex justify-between gap-3"><span className="font-bold">#{order.id.slice(0, 8).toUpperCase()}</span><span className="text-right text-xs text-muted-foreground">from {order.kitchens?.name}</span></div>
      {order.rider_id === null && <Button variant="outline" className="w-full" disabled={claiming} onClick={claim}><Navigation className="h-4 w-4" aria-hidden="true" />{claiming ? "Claiming delivery…" : "Start Live GPS"}</Button>}
      {claimedByOther && <p className="rounded-md bg-muted p-2 text-xs font-semibold text-muted-foreground">Live GPS assigned to another delivery partner</p>}
      {claimedByMe && sharing && <p role="status" className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 text-xs font-bold text-success"><Navigation className="h-3.5 w-3.5" aria-hidden="true" /> Live GPS Sharing Active</p>}
      {claimedByMe && error && <p role="alert" className="rounded-md bg-destructive/10 p-2 text-xs font-semibold text-destructive">{error}</p>}
      {claimedByMe && !sharing && !error && <p role="status" className="text-xs text-muted-foreground">Starting live GPS sharing…</p>}
      <p className="font-semibold">{order.customer_name}</p>
      <ScheduledBadge date={order.scheduled_date} slot={order.meal_slot} time={order.scheduled_time} />
      {order.gate_drop && <p className="rounded-md bg-accent p-2 text-xs font-semibold">Gate Drop: {GATE_DROP_NOTE}</p>}
      <p className="flex gap-1 text-muted-foreground"><MapPin className="h-4 w-4 shrink-0" /> {order.delivery_address}</p>
      {order.delivery_instructions && <p className="rounded-md bg-muted p-2 text-xs">📝 {order.delivery_instructions}</p>}
      <p className={`rounded-md px-2 py-1 text-center font-bold ${order.payment_status === "paid" ? "bg-success text-primary-foreground" : "bg-accent text-accent-foreground"}`}>
        {order.payment_status === "paid" ? "Paid" : `Collect Cash ${inr(order.grand_total)}`}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {order.gate_drop || !order.customer_phone ? <Button variant="outline" disabled><Phone className="h-4 w-4" />{order.gate_drop ? "No call needed" : "No phone"}</Button> : <Button variant="outline" asChild><a href={`tel:${order.customer_phone}`}><Phone className="h-4 w-4" /> Call</a></Button>}
        <Button onClick={() => onDeliver(order.id)}>Mark Delivered</Button>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/_authenticated/partner/delivery")({
  head: () => ({ meta: [{ title: "Delivery Partner — TiffinBlend" }, { name: "description", content: "Manage TiffinBlend deliveries, scheduled meals and gate drops." }, { property: "og:title", content: "Delivery Partner — TiffinBlend" }, { property: "og:description", content: "Manage TiffinBlend deliveries, scheduled meals and gate drops." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: Delivery,
});

function Delivery() {
  const { user } = Route.useRouteContext();
  const roles = useRoles(user.id);
  const qc = useQueryClient();
  const allowed = roles.data?.isAdmin || roles.data?.isDelivery;
  const q = useQuery({
    queryKey: ["delivery-orders"],
    enabled: !!allowed,
    refetchInterval: 8000,
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("*, kitchens(name, phone)").eq("status", "Out for Delivery").order("created_at");
      if (error) throw error;
      return data;
    },
  });
  if (!roles.isFetched) return <p className="p-6 text-sm text-muted-foreground">Loading…</p>;
  if (!allowed) return (
    <div className="p-8 text-center">
      <p className="font-semibold">You're not a delivery partner yet</p>
      <p className="mt-1 text-sm text-muted-foreground">Ask the TiffinBlend admin to add your email as a delivery partner.</p>
    </div>
  );
  const deliver = async (id: string) => {
    const { error } = await supabase.rpc("update_order_status", { _order_id: id, _status: "Delivered" });
    if (error) return void toast.error(error.message);
    toast.success("Marked delivered");
    qc.invalidateQueries({ queryKey: ["delivery-orders"] });
  };
  return (
    <div className="space-y-3 p-4">
      <h1 className="text-xl font-extrabold">Delivery Partner</h1>
      {q.data?.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">No orders out for delivery right now.</p>}
      {q.data?.map((order) => <DeliveryOrderCard key={order.id} order={order} currentUserId={user.id} onDeliver={deliver} />)}
    </div>
  );
}
