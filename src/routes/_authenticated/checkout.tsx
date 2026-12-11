import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CreditCard, Banknote } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCart } from "@/lib/cart";
import { useCouponUses } from "@/lib/useCouponUses";
import { computeBill, inr } from "@/lib/pricing";
import { BillCard } from "@/components/BillCard";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { DELIVERY_TIMES, formatWindow, paymentForSchedule, scheduleDate, timeAvailable, scheduleSummary } from "@/lib/deliverySchedule";
import { GATE_DROP_NOTE } from "@/lib/orderPreferences";

export const Route = createFileRoute("/_authenticated/checkout")({
  head: () => ({ meta: [{ title: "Checkout — TiffinBlend" }, { name: "description", content: "Choose your TiffinBlend delivery schedule, gate drop and payment method." }, { property: "og:title", content: "Checkout — TiffinBlend" }, { property: "og:description", content: "Choose your TiffinBlend delivery schedule, gate drop and payment method." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: Checkout,
});

function Checkout() {
  const { user } = Route.useRouteContext();
  const { cart, itemTotal, note, coupon, clear } = useCart();
  const uses = useCouponUses(user.id);
  const navigate = useNavigate();
  const [doorstep, setDoorstep] = useState<string | null>(null);
  const [instr, setInstr] = useState("");
  const [pay, setPay] = useState<"cod" | "razorpay">("cod");
  const [busy, setBusy] = useState(false);
  const [scheduled, setScheduled] = useState(false);
  const [day, setDay] = useState<"today" | "tomorrow">("today");
  const [time, setTime] = useState("13:00");
  const [gateDrop, setGateDrop] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  const date = now ? scheduleDate(day, now) : "";
  useEffect(() => {
    if (!now || !scheduled) return;
    const available = DELIVERY_TIMES.filter((t) => timeAvailable(date, t, now));
    const first = available[0];
    if (!first && day === "today") setDay("tomorrow");
    else if (first && !available.includes(time)) setTime(first);
  }, [now, scheduled, date, day, time]);
  const addresses = useQuery({
    queryKey: ["doorsteps", user.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("doorsteps").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  useEffect(() => {
    const first = addresses.data?.[0];
    if (!doorstep && first) setDoorstep(first.id);
  }, [addresses.data, doorstep]);

  const payment = paymentForSchedule(scheduled, pay);
  const bill = computeBill(itemTotal, coupon, uses.data ?? 0, payment);
  if (!cart) {
    return <div className="p-8 text-center"><p>Your cart is empty.</p><Link to="/" className="text-primary">Browse kitchens</Link></div>;
  }

  const place = async () => {
    if (!doorstep) return void toast.error("Add a delivery address first");
    if (payment === "razorpay") return void toast.error("Online payments are not set up yet. Choose Deliver Now with Cash on Delivery.");
    if (scheduled && (!now || !timeAvailable(date, time, now))) return void toast.error("Choose a window starting at least 45 minutes from now");
    if (bill.couponError) return void toast.error(bill.couponError);
    setBusy(true);
    try {
    const { data, error } = await supabase.rpc("place_order_v3", {
      _kitchen_id: cart.kitchen_id,
      _items: cart.lines.map((l) => ({ dish_id: l.dish_id, qty: l.qty })),
      _coupon: coupon && !bill.couponError ? coupon : "",
      _doorstep_id: doorstep,
      _cooking: note,
      _delivery_instr: instr,
      _payment_method: payment,
      _gate_drop: gateDrop,
      ...(scheduled ? { _scheduled_date: date, _scheduled_time: time } : {}),
    });
    if (error) return void toast.error(error.message);
    clear();
    navigate({ to: "/order-success/$id", params: { id: data }, replace: true });
    } catch { toast.error("Could not place your order. Please try again."); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-4 p-4">
      <h1 className="text-xl font-extrabold">Checkout</h1>
      <section className="rounded-2xl border bg-card p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">Deliver to Doorstep</h2>
          <Link to="/doorsteps" className="text-sm font-semibold text-primary">+ Add / Manage</Link>
        </div>
        {addresses.data?.length === 0 && <p className="mt-2 text-sm text-muted-foreground">No saved Doorsteps yet. Add one to continue.</p>}
        <div className="mt-2 space-y-2">
          {addresses.data?.map((a) => (
            <label key={a.id} className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${doorstep === a.id ? "border-primary bg-accent" : ""}`}>
              <input type="radio" name="doorstep" checked={doorstep === a.id} onChange={() => setDoorstep(a.id)} className="accent-[var(--primary)]" />
              <div className="min-w-0 text-sm">
                <p className="font-bold">{a.label}</p>
                <p className="text-muted-foreground">{a.address}{a.landmark ? `, near ${a.landmark}` : ""}, {a.area}</p>
              </div>
            </label>
          ))}
        </div>
        <label htmlFor="instr" className="mt-3 block text-sm font-semibold">Delivery Instructions</label>
        <Textarea id="instr" value={instr} onChange={(e) => setInstr(e.target.value)} maxLength={500} placeholder="e.g. Leave at security gate, call on arrival" className="mt-1" />
        <label htmlFor="gate-drop" className="mt-3 flex cursor-pointer items-start gap-2 text-sm">
          <Checkbox id="gate-drop" checked={gateDrop} onCheckedChange={(checked) => setGateDrop(checked === true)} className="mt-0.5" />
          <span>Gate Drop Mode ({GATE_DROP_NOTE})</span>
        </label>
      </section>

      <section className="space-y-3 border-t pt-4">
        <h2 className="font-bold">Delivery Schedule</h2>
        <div className="grid gap-2" role="radiogroup" aria-label="Delivery Schedule">
          <label className={`flex cursor-pointer items-center gap-3 rounded-md border p-3 text-sm font-semibold ${!scheduled ? "border-primary bg-accent" : ""}`}>
            <input type="radio" name="schedule" checked={!scheduled} onChange={() => setScheduled(false)} />Deliver Now (30–40 mins)
          </label>
          <label className={`flex cursor-pointer items-center gap-3 rounded-md border p-3 text-sm font-semibold ${scheduled ? "border-primary bg-accent" : ""}`}>
            <input type="radio" name="schedule" checked={scheduled} onChange={() => { setScheduled(true); setPay("razorpay"); }} />Schedule for Later
          </label>
        </div>
        {scheduled && <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Delivery day">
            <Button variant={day === "today" ? "default" : "outline"} onClick={() => setDay("today")}>Today</Button>
            <Button variant={day === "tomorrow" ? "default" : "outline"} onClick={() => setDay("tomorrow")}>Tomorrow</Button>
          </div>
          <label htmlFor="delivery-time" className="block text-sm font-semibold">Delivery Window</label>
          <select id="delivery-time" value={time} onChange={(e) => setTime(e.target.value)} className="h-10 w-full rounded-md border bg-card px-2 text-sm">
            {DELIVERY_TIMES.filter((t) => now && timeAvailable(date, t, now)).map((t) => <option key={t} value={t}>{formatWindow(t)}</option>)}
          </select>
          {now && <p className="text-sm font-semibold text-scheduled">{scheduleSummary(date, time, now)}</p>}
          <p className="text-xs text-muted-foreground">Online Payment required to confirm scheduled meal slots</p>
        </div>}
      </section>

      <section className="rounded-2xl border bg-card p-4">
        <h2 className="font-bold">Payment</h2>
        <div className="mt-2 space-y-2">
          <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 ${payment === "razorpay" ? "border-primary bg-accent" : ""}`}>
            <input type="radio" name="pay" checked={payment === "razorpay"} onChange={() => setPay("razorpay")} />
            <CreditCard className="h-5 w-5 text-primary" />
            <div className="min-w-0 text-sm"><p className="font-semibold">Pay via UPI / Card (Razorpay)</p><span className="text-xs font-bold text-success">Recommended · Save ₹10!</span><p className="text-xs text-muted-foreground">Payments are not set up yet</p></div>
          </label>
          <label className={`flex items-center gap-3 rounded-xl border p-3 ${scheduled ? "cursor-not-allowed opacity-50" : "cursor-pointer"} ${payment === "cod" ? "border-primary bg-accent" : ""}`}>
            <input type="radio" name="pay" checked={payment === "cod"} disabled={scheduled} onChange={() => setPay("cod")} />
            <Banknote className="h-5 w-5 text-success" />
            <p className="text-sm font-semibold">Cash on Delivery (COD)</p>
          </label>
        </div>
        {payment === "cod" && <p className="mt-3 text-xs font-semibold text-primary">Pay via UPI to skip the ₹10 COD fee!</p>}
      </section>

      <BillCard bill={bill} />
      {coupon && bill.couponError && <p className="text-xs text-destructive">Coupon not applied: {bill.couponError}</p>}

      <Button className="h-12 w-full text-base font-bold" disabled={busy || payment === "razorpay" || !doorstep || !!bill.couponError} onClick={place}>
        {payment === "razorpay" ? "Online payments not set up yet" : busy ? "Placing order…" : `Place Order · ${inr(bill.grandTotal)}`}
      </Button>
    </div>
  );
}
