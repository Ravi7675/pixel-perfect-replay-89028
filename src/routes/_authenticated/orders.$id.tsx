import { GateBuddyCard } from "@/components/GateBuddyCard";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Check, Phone, Star, RotateCcw, CircleHelp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCart } from "@/lib/cart";
import { inr } from "@/lib/pricing";
import { ORDER_STEPS, type OrderItem } from "@/lib/constants";
import { VegMark } from "@/components/VegMark";
import { Button } from "@/components/ui/button";
import { ScheduledBadge } from "@/components/ScheduledBadge";
import { canCancelOrder, cancellationClosedMessage, cancellationRemaining, countdown, kitchenConfirmationDelayed, kitchenHasAcceptedOrder, useOrderClock } from "@/lib/orderTiming";
import { GATE_DROP_NOTE } from "@/lib/orderPreferences";
import { SupportChatDialog } from "@/components/SupportChat";
import { RiderTrackingCard } from "@/components/RiderTrackingCard";
import { deliveryStageMessage } from "@/lib/riderTracking";
import { useOrderRealtime } from "@/lib/useOrderRealtime";

export const Route = createFileRoute("/_authenticated/orders/$id")({
  head: () => ({ meta: [{ title: "Track Order — TiffinBlend" }, { name: "description", content: "Track your TiffinBlend meal, delivery date, slot and order bill." }, { property: "og:title", content: "Track Order — TiffinBlend" }, { property: "og:description", content: "Track your TiffinBlend meal, delivery date, slot and order bill." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: Track,
});

function Track() {
  const { id } = Route.useParams();
  const { user } = Route.useRouteContext();
  const now = useOrderClock();
  const [cancelling, setCancelling] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const qc = useQueryClient();
  const { load } = useCart();
  const navigate = useNavigate();
  useOrderRealtime(id);
  const q = useQuery({
    queryKey: ["order", id],
    refetchInterval: 5000,
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("*, kitchens(name, phone, area)").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const o = q.data;
  if (q.isLoading) return <p className="p-6 text-sm text-muted-foreground">Loading…</p>;
  if (!o) return <p className="p-6 text-center">Order not found. <Link to="/orders" className="text-primary">My orders</Link></p>;
  const items = o.items as unknown as OrderItem[];
  const stepIdx = ORDER_STEPS.indexOf(o.status as (typeof ORDER_STEPS)[number]);
  const cancellationSeconds = cancellationRemaining(o, now);
  const delayedConfirmation = kitchenConfirmationDelayed(o, now);
  const canCancel = canCancelOrder(o, now);
  const stageMessage = deliveryStageMessage(o.status, o.kitchens?.area ?? "your area");
  const timeline = [o.status === "Placed" ? "Order Placed (Awaiting Kitchen Acceptance)" : "Order Placed & Confirmed", "Kitchen Preparing Your Meal", "Picked Up & Out for Delivery", "Delivered at Doorstep"];
  const durations = [o.status === "Placed" ? "Awaiting acceptance" : "Confirmed", o.status === "Placed" ? "Prep time set on acceptance" : `Kitchen estimate: ${o.prep_time_mins} mins`, "Live traffic dependent", ""];
  const refresh = () => qc.invalidateQueries({ queryKey: ["order", id] });

  const cancel = async () => {
    if (!canCancel) return;
    setCancelling(true);
    try {
      const { error } = await supabase.rpc("update_order_status", { _order_id: id, _status: "Cancelled" });
      if (error) { refresh(); return void toast.error(error.message); }
      toast.success("Order cancelled");
      refresh();
      qc.invalidateQueries({ queryKey: ["coupon-uses"] });
      qc.invalidateQueries({ queryKey: ["orders"] });
    } catch { toast.error("Could not cancel order. Please try again."); }
    finally { setCancelling(false); }
  };
  const rate = async (r: number) => {
    const { error } = await supabase.rpc("rate_order", { _order_id: id, _rating: r });
    if (error) return void toast.error(error.message);
    toast.success("Thanks for rating!");
    refresh();
  };
  const reorder = () => {
    load({ kitchen_id: o.kitchen_id, kitchen_name: o.kitchens?.name ?? "", lines: items.map((i) => ({ dish_id: i.dish_id, name: i.name, price: i.price, is_veg: i.is_veg, qty: i.qty })) });
    navigate({ to: "/cart" });
  };

  return (
    <div className="space-y-4 p-4">
      <div>
        <p className="text-xs text-muted-foreground">Order #{o.id.slice(0, 8).toUpperCase()}</p>
        <h1 className="text-xl font-extrabold">{o.kitchens?.name}</h1>
        <ScheduledBadge date={o.scheduled_date} slot={o.meal_slot} time={o.scheduled_time} />
        {o.status === "Placed" && (
          <div className="mt-3" aria-live="polite">
            <p className="text-sm font-semibold">Waiting for kitchen confirmation...</p>
            {delayedConfirmation && <p role="alert" className="mt-2 inline-flex rounded-full bg-destructive/10 px-3 py-1 text-xs font-bold text-destructive">Delayed — Kitchen confirmation pending (Call Support or Cancel)</p>}
          </div>
        )}
      </div>

      {stageMessage && <div className="border-y py-3" aria-live="polite"><p className="text-sm font-semibold">{stageMessage}</p>{o.status === "Preparing" && <p className="mt-1 text-xs text-muted-foreground">Kitchen preparation estimate: {o.prep_time_mins} mins</p>}</div>}

      {o.status === "Out for Delivery" && <RiderTrackingCard orderId={o.id} kitchenName={o.kitchens?.name ?? "Kitchen"} kitchenArea={o.kitchens?.area ?? "Marathahalli"} deliveryAddress={o.delivery_address} riderLat={o.rider_lat} riderLng={o.rider_lng} riderLocationAt={o.rider_location_at} />}

      <section className="border-b py-4">
        {o.status === "Cancelled" ? (
          <p className="font-bold text-destructive">This order was cancelled.</p>
        ) : (
          <ol className="space-y-0">
            {ORDER_STEPS.map((s, i) => {
              const done = i <= stepIdx && (i !== 0 || kitchenHasAcceptedOrder(o));
              return (
                <li key={s} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className={`flex h-7 w-7 items-center justify-center rounded-full border-2 ${done ? "border-success bg-success text-primary-foreground" : "border-border bg-card"}`}>
                      {done && <Check className="h-4 w-4" />}
                    </span>
                    {i < ORDER_STEPS.length - 1 && <span className={`h-8 w-0.5 ${i < stepIdx ? "bg-success" : "bg-border"}`} />}
                  </div>
                  <p className={`pt-1 text-sm ${i === stepIdx ? "font-extrabold" : done ? "font-semibold" : "text-muted-foreground"}`}>{timeline[i]}<span className="ml-2 text-xs font-normal text-muted-foreground">{durations[i]}</span></p>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <div className="grid grid-cols-2 gap-2">
        {o.kitchens?.phone && (
          <Button variant="outline" asChild><a href={`tel:${o.kitchens.phone}`}><Phone className="h-4 w-4" /> Call Kitchen</a></Button>
        )}
        <Button variant="outline" onClick={() => setSupportOpen(true)}><CircleHelp className="h-4 w-4" /> Support</Button>
      </div>
      <Button variant="outline" className="w-full" onClick={() => setSupportOpen(true)}><CircleHelp className="h-4 w-4" /> Need Help?</Button>

      {o.status !== "Cancelled" && o.status !== "Delivered" && (canCancel ? <Button variant="destructive" className="h-auto min-h-12 w-full whitespace-normal py-3 text-center text-sm" disabled={cancelling} onClick={cancel}>{cancelling ? "Cancelling…" : delayedConfirmation ? "Cancel Order — kitchen confirmation delayed" : o.scheduled_date ? `Cancel Order (${countdown(cancellationSeconds)} left — free cancellation until 60 mins before delivery)` : `Cancel Order (${countdown(cancellationSeconds)} left)`}</Button> : <p className="rounded-md bg-muted p-3 text-sm font-semibold">{cancellationClosedMessage(o)}</p>)}

      {o.status === "Delivered" && (
        <section className="space-y-3 rounded-2xl border bg-card p-4">
          <p className="font-bold">{o.rating ? "Your rating" : "Rate this order"}</p>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((r) => (
              <button key={r} aria-label={`Rate ${r} stars`} onClick={() => rate(r)}>
                <Star className={`h-8 w-8 ${o.rating && r <= o.rating ? "fill-primary text-primary" : "text-muted-foreground"}`} />
              </button>
            ))}
          </div>
          <Button className="w-full" onClick={reorder}><RotateCcw className="h-4 w-4" /> Reorder</Button>
        </section>
      )}

      <GateBuddyCard kitchenId={o.kitchen_id} kitchenName={o.kitchens?.name ?? "your kitchen"} invite={o.scheduled_date && o.scheduled_time && ["Placed", "Preparing"].includes(o.status) ? { orderId: o.id, kitchenId: o.kitchen_id, date: o.scheduled_date, time: o.scheduled_time.slice(0, 5) } : null} />
      {o.friday_reward && <p className="rounded-full bg-success/10 px-3 py-2 text-xs font-bold text-success">🔥 {o.friday_reward}</p>}
      {o.buddy_order_id && <p className="text-xs font-semibold text-success">Gate Buddy — delivery and platform fees waived</p>}
      <section className="rounded-2xl border bg-card p-4 text-sm">
        <h2 className="mb-2 font-bold">Items</h2>
        {items.map((i) => (
          <div key={i.dish_id} className="flex items-center justify-between py-1">
            <span className="flex items-center gap-2"><VegMark veg={i.is_veg} /> {i.qty}× {i.name}</span>
            <span>{inr(i.price * i.qty)}</span>
          </div>
        ))}
        <div className="mt-2 space-y-1 border-t pt-2 text-muted-foreground">
          <div className="flex justify-between"><span>Item Total</span><span>{inr(o.item_total)}</span></div>
          {o.discount > 0 && <div className="flex justify-between text-success"><span>Coupon ({o.coupon_code})</span><span>−{inr(o.discount)}</span></div>}
          <div className="flex justify-between"><span>Delivery Fee</span><span>{o.delivery_fee ? inr(o.delivery_fee) : "FREE"}</span></div>
          <div className="flex justify-between"><span>Platform Fee</span><span>{inr(o.platform_fee)}</span></div>
          <div className="flex justify-between"><span>COD Handling Fee</span><span>{inr(o.cod_handling_fee)}</span></div>
        </div>
        <div className="mt-2 flex justify-between font-extrabold"><span>Grand Total</span><span>{inr(o.grand_total)}</span></div>
        <p className="mt-2 text-xs text-muted-foreground">{o.payment_method === "cod" ? "Cash on Delivery" : "Paid online"} · {o.delivery_address}</p>
        {o.gate_drop && <p className="mt-2 text-xs font-semibold">Gate Drop: {GATE_DROP_NOTE}</p>}
        {o.cooking_instructions && <p className="mt-2 text-xs">Cooking Notes: {o.cooking_instructions}</p>}
        {o.delivery_instructions && <p className="mt-2 text-xs">Delivery Instructions: {o.delivery_instructions}</p>}
      </section>
      <SupportChatDialog open={supportOpen} onOpenChange={setSupportOpen} customerName={typeof user.user_metadata["full_name"] === "string" ? user.user_metadata["full_name"] : "Customer"} order={{ id: o.id, canCancel }} onCancel={cancel} cancelling={cancelling} />
    </div>
  );
}
