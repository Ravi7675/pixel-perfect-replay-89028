import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Phone, MapPin } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useRoles } from "@/lib/auth";
import { inr } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
import { ScheduledBadge } from "@/components/ScheduledBadge";
import { GATE_DROP_NOTE } from "@/lib/orderPreferences";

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
      {q.data?.map((o) => (
        <div key={o.id} className="space-y-2 rounded-2xl border bg-card p-4 text-sm">
          <div className="flex justify-between"><span className="font-bold">#{o.id.slice(0, 8).toUpperCase()}</span><span className="text-xs text-muted-foreground">from {o.kitchens?.name}</span></div>
          <p className="font-semibold">{o.customer_name}</p>
          <ScheduledBadge date={o.scheduled_date} slot={o.meal_slot} time={o.scheduled_time} />
          {o.gate_drop && <p className="rounded-md bg-accent p-2 text-xs font-semibold">Gate Drop: {GATE_DROP_NOTE}</p>}
          <p className="flex gap-1 text-muted-foreground"><MapPin className="h-4 w-4 shrink-0" /> {o.delivery_address}</p>
          {o.delivery_instructions && <p className="rounded-md bg-muted p-2 text-xs">📝 {o.delivery_instructions}</p>}
          <p className={`rounded-md px-2 py-1 text-center font-bold ${o.payment_status === "paid" ? "bg-success text-primary-foreground" : "bg-accent text-accent-foreground"}`}>
            {o.payment_status === "paid" ? "Paid" : `Collect Cash ${inr(o.grand_total)}`}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {o.gate_drop || !o.customer_phone ? <Button variant="outline" disabled><Phone className="h-4 w-4" />{o.gate_drop ? "No call needed" : "No phone"}</Button> : <Button variant="outline" asChild><a href={`tel:${o.customer_phone}`}><Phone className="h-4 w-4" /> Call</a></Button>}
            <Button onClick={() => deliver(o.id)}>Mark Delivered</Button>
          </div>
        </div>
      ))}
    </div>
  );
}
