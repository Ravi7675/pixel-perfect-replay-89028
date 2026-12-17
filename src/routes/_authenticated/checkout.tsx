import { GateBuddyCard } from "@/components/GateBuddyCard";
import { buddyBill } from "@/lib/homestyle";
import { indiaDate } from "@/lib/deliverySchedule";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { beginOnlineCheckout, confirmOnlineCheckout, razorpayStatus, resumeOnlineCheckout } from "@/lib/razorpay.functions";
import { openRazorpay } from "@/lib/razorpay";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { SICK_DAY_NOTE } from "@/lib/foodSearch";
import { appendPreference } from "@/lib/orderPreferences";
import { GATE_DROP_NOTE } from "@/lib/orderPreferences";
import { useCustomerPlace } from "@/lib/customerPlace";
import { Textarea as AddressTextarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_authenticated/checkout")({
  head: () => ({ meta: [{ title: "Checkout — TiffinBlend" }, { name: "description", content: "Choose your TiffinBlend delivery schedule, gate drop and payment method." }, { property: "og:title", content: "Checkout — TiffinBlend" }, { property: "og:description", content: "Choose your TiffinBlend delivery schedule, gate drop and payment method." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: Checkout,
});

function Checkout() {
  const { user } = Route.useRouteContext();
  const { cart, itemTotal, note, coupon, clear, sickDay, buddyInvite, setBuddyInvite } = useCart();
  const uses = useCouponUses(user.id);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { place: customerPlace } = useCustomerPlace();
  const [suggestedAddress, setSuggestedAddress] = useState("");
  const [addressEdited, setAddressEdited] = useState(false);
  useEffect(() => {
    if (customerPlace && !addressEdited) setSuggestedAddress(customerPlace.address);
  }, [customerPlace, addressEdited]);
  const beginPayment = useServerFn(beginOnlineCheckout);
  const confirmPayment = useServerFn(confirmOnlineCheckout);
  const resumePayment = useServerFn(resumeOnlineCheckout);
  const checkPaymentStatus = useServerFn(razorpayStatus);
  const paymentStatus = useQuery({ queryKey: ["razorpay-ready", user.id], queryFn: () => checkPaymentStatus() });
  const [retryCheckout, setRetryCheckout] = useState<string | null>(null);
  const pending = useQuery({ queryKey: ["pending-checkout", user.id], queryFn: async () => {
    const { data, error } = await supabase.from("payment_checkouts").select("id").is("order_id", null).not("razorpay_order_id", "is", null).order("created_at", { ascending: false }).limit(1);
    if (error) throw error;
    return data[0]?.id ?? null;
  } });
  useEffect(() => {
    if (!pending.data) return;
    setRetryCheckout(pending.data);
    let active = true;
    confirmPayment({ data: { checkoutId: pending.data } }).then(result => {
      if (active && result.orderId) { clear(); navigate({ to: "/order-success/$id", params: { id: result.orderId }, replace: true }); }
    }).catch(() => { if (active) toast.error("Could not check your previous payment. Retry confirmation before paying again."); });
    return () => { active = false; };
  }, [pending.data, confirmPayment, clear, navigate]);
  const [doorstep, setDoorstep] = useState<string | null>(null);
  const saveDetectedAddress = useMutation({
    mutationFn: async () => {
      if (!suggestedAddress.trim() || !customerPlace) throw new Error("Please enter Address");
      const { data, error } = await supabase.from("doorsteps").insert({ user_id: user.id, label: "Home", address: suggestedAddress.trim(), area: customerPlace.hub, landmark: "" }).select("id").single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: (id) => { setDoorstep(id); void qc.invalidateQueries({ queryKey: ["doorsteps", user.id] }); toast.success("Delivery address saved and selected"); },
    onError: () => toast.error("Could not save the address. Please check it and try again."),
  });
  const [instr, setInstr] = useState("");
  useEffect(() => { if (sickDay) setInstr((current) => appendPreference(current, SICK_DAY_NOTE)); }, [sickDay]);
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
  useEffect(() => {
    if (!buddyInvite) return;
    setScheduled(true); setPay("razorpay"); setTime(buddyInvite.time);
    setDay(buddyInvite.date === indiaDate(new Date()) ? "today" : "tomorrow");
  }, [buddyInvite]);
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
  const buddyEligible = useQuery({ queryKey: ["gate-buddy", buddyInvite?.orderId, cart?.kitchen_id, doorstep, scheduled, date, time], enabled: !!(buddyInvite?.orderId && cart && doorstep && scheduled && date), refetchInterval: 15000, queryFn: async () => {
    const { data, error } = await supabase.rpc("gate_buddy_preview", { _host: buddyInvite!.orderId!, _kitchen: cart!.kitchen_id, _doorstep: doorstep!, _date: date, _time: time });
    if (error) throw error;
    return data;
  } });
  const rewardDate = scheduled ? date : now ? indiaDate(now) : "";
  const fridayReward = useQuery({ queryKey: ["friday-reward", user.id, rewardDate], enabled: !!rewardDate, refetchInterval: 30000, queryFn: async () => {
    const { data, error } = await supabase.rpc("my_friday_reward", { _date: rewardDate });
    if (error) throw error;
    return data;
  } });
  const verifiedBuddy = scheduled && !!buddyInvite?.orderId && buddyEligible.data === true;
  const bill = buddyBill(computeBill(itemTotal, coupon, uses.data ?? 0, payment), verifiedBuddy);
  if (!cart) {
    return <div className="p-8 text-center"><p>Your cart is empty.</p><Link to="/" className="text-primary">Browse kitchens</Link></div>;
  }

  const place = async () => {
    if (!doorstep) return void toast.error("Please enter Address");
    if (payment === "razorpay" && !paymentStatus.data?.ready) return void toast.error("Online payments are not set up yet");
    if (scheduled && (!now || !timeAvailable(date, time, now))) return void toast.error("Choose a window starting at least 45 minutes from now");
    if (bill.couponError) return void toast.error(bill.couponError);
    setBusy(true);
    try {
    const input = {
      _kitchen_id: cart.kitchen_id,
      _items: cart.lines.map((l) => ({ dish_id: l.dish_id, qty: l.qty })),
      _coupon: coupon && !bill.couponError ? coupon : "",
      _doorstep_id: doorstep,
      _cooking: sickDay ? appendPreference(note, SICK_DAY_NOTE) : note,
      _delivery_instr: instr,
      
      _gate_drop: gateDrop,
      ...(verifiedBuddy && buddyInvite?.orderId ? { _buddy_order: buddyInvite.orderId } : {}),
      ...(scheduled ? { _scheduled_date: date, _scheduled_time: time } : {}),
    };
    if (payment === "razorpay") {
      const existing = retryCheckout ? await confirmPayment({ data: { checkoutId: retryCheckout } }) : null;
      let orderId = existing?.orderId ?? null;
      if (!orderId) {
        const attempt = retryCheckout ? await resumePayment({ data: { checkoutId: retryCheckout } }) : await beginPayment({ data: input });
        setRetryCheckout(attempt.checkoutId);
        orderId = await openRazorpay(attempt, async () => (await confirmPayment({ data: { checkoutId: attempt.checkoutId } })).orderId);
      }
      if (!orderId) { toast.info("Payment not confirmed. Your cart is safe; no customer order was created."); return; }
      clear();
      navigate({ to: "/order-success/$id", params: { id: orderId }, replace: true });
      return;
    }
    const { data, error } = await supabase.rpc("place_order_v4", { ...input, _payment_method: "cod" });
    if (error) return void toast.error(error.message);
    clear();
    navigate({ to: "/order-success/$id", params: { id: data }, replace: true });
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not place your order. Please try again."); }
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
        {!doorstep && customerPlace && <div className="mt-3 space-y-2 rounded-xl border bg-muted/40 p-3">
          <label htmlFor="detected-address" className="block text-sm font-semibold">Detected address — review and complete</label>
          <AddressTextarea id="detected-address" value={suggestedAddress} maxLength={500} onChange={(event) => { setAddressEdited(true); setSuggestedAddress(event.target.value); }} />
          <p className="text-xs text-muted-foreground">Add your flat / house number and building before saving. This suggestion is not a selected delivery address.</p>
          {customerPlace.outside ? <p className="text-xs text-muted-foreground">Not yet live in {customerPlace.town} — browsing Marathahalli kitchens. Choose a supported Bengaluru delivery address.</p> : <Button type="button" size="sm" variant="outline" disabled={saveDetectedAddress.isPending || !suggestedAddress.trim()} onClick={() => saveDetectedAddress.mutate()}>Save &amp; select address</Button>}
        </div>}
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
            <div className="min-w-0 text-sm"><p className="font-semibold">Pay via UPI / Card (Razorpay)</p><span className="text-xs font-bold text-success">Recommended · Save ₹10!</span><p className="text-xs text-muted-foreground">{paymentStatus.data?.ready ? "Secure INR payments via Razorpay" : "Payments are not set up yet"}</p></div>
          </label>
          <label className={`flex items-center gap-3 rounded-xl border p-3 ${scheduled ? "cursor-not-allowed opacity-50" : "cursor-pointer"} ${payment === "cod" ? "border-primary bg-accent" : ""}`}>
            <input type="radio" name="pay" checked={payment === "cod"} disabled={scheduled} onChange={() => setPay("cod")} />
            <Banknote className="h-5 w-5 text-success" />
            <p className="text-sm font-semibold">Cash on Delivery (COD)</p>
          </label>
        </div>
        {payment === "cod" && <p className="mt-3 text-xs font-semibold text-primary">Pay via UPI to skip the ₹10 COD fee!</p>}
      </section>

      {retryCheckout && <section className="rounded-xl border p-3 text-sm"><p>Your previous checkout is saved. Retrying online payment uses its original items, delivery choices and total.</p><Button variant="outline" className="mt-2" disabled={busy} onClick={async () => {
        setBusy(true);
        try { const result = await confirmPayment({ data: { checkoutId: retryCheckout } }); if (result.orderId) { clear(); navigate({ to: "/order-success/$id", params: { id: result.orderId }, replace: true }); } else toast.info("Payment has not been confirmed. No order was created."); }
        catch (error) { toast.error(error instanceof Error ? error.message : "Please retry confirmation"); } finally { setBusy(false); }
      }}>Retry Payment Confirmation</Button></section>}
      <GateBuddyCard kitchenId={cart.kitchen_id} kitchenName={cart.kitchen_name} draft={scheduled && date ? { date, time } : null} />
      {buddyInvite && <div className="rounded-xl border bg-accent p-3 text-xs"><p className="font-semibold">{verifiedBuddy ? "Gate Buddy verified — Delivery ₹0 · Platform ₹0" : buddyInvite.orderId ? "Gate Buddy pending — select the invited kitchen, same address and scheduled window" : "Draft slot invitation — fees stay unchanged until a neighbor has placed an order"}</p><p className="mt-1">The original neighbor order must still be waiting or preparing. Fee eligibility is checked again before payment.</p><Button type="button" size="sm" variant="outline" className="mt-2" onClick={() => setBuddyInvite(null)}>Remove Gate Buddy invitation</Button></div>}
      {fridayReward.data === true && <p className="rounded-full bg-success/10 px-3 py-2 text-xs font-bold text-success">🔥 Friday Sweet / Buttermilk · ₹0 — streak reward unlocked</p>}
      <BillCard bill={bill} />
      {coupon && bill.couponError && <p className="text-xs text-destructive">Coupon not applied: {bill.couponError}</p>}

      {!doorstep && <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-destructive bg-destructive/10 p-3">
        <p className="text-sm font-semibold text-destructive">Please enter Address</p>
        <Link to="/doorsteps" className="shrink-0 rounded-md border border-primary px-3 py-2 text-sm font-semibold text-primary">+ Add Address</Link>
      </div>}
      <Button className="h-12 w-full text-base font-bold" disabled={busy || (payment === "razorpay" && !paymentStatus.data?.ready) || !!bill.couponError} onClick={place}>
        {busy ? "Confirming order…" : payment === "razorpay" ? paymentStatus.data?.ready ? retryCheckout ? "Resume Saved Razorpay Checkout" : `Pay Securely · ${inr(bill.grandTotal)}` : "Online payments not set up yet" : `Place Order · ${inr(bill.grandTotal)}`}
      </Button>
    </div>
  );
}
