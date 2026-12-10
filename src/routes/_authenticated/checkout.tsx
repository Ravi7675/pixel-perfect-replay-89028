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

export const Route = createFileRoute("/_authenticated/checkout")({
  head: () => ({ meta: [{ title: "Checkout — TiffinBlend" }, { name: "robots", content: "noindex" }] }),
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

  const bill = computeBill(itemTotal, coupon, uses.data ?? 0);
  if (!cart) {
    return <div className="p-8 text-center"><p>Your cart is empty.</p><Link to="/" className="text-primary">Browse kitchens</Link></div>;
  }

  const place = async () => {
    if (!doorstep) return void toast.error("Add a delivery address first");
    if (pay === "razorpay") return void toast.error("Online payment isn't set up yet. Please choose Cash on Delivery.");
    setBusy(true);
    const { data, error } = await supabase.rpc("place_order", {
      _kitchen_id: cart.kitchen_id,
      _items: cart.lines.map((l) => ({ dish_id: l.dish_id, qty: l.qty })),
      _coupon: coupon && !bill.couponError ? coupon : "",
      _doorstep_id: doorstep,
      _cooking: note,
      _delivery_instr: instr,
      _payment_method: pay,
    });
    setBusy(false);
    if (error) return void toast.error(error.message);
    clear();
    navigate({ to: "/order-success/$id", params: { id: data }, replace: true });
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
      </section>

      <section className="rounded-2xl border bg-card p-4">
        <h2 className="font-bold">Payment</h2>
        <div className="mt-2 space-y-2">
          <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 ${pay === "razorpay" ? "border-primary bg-accent" : ""}`}>
            <input type="radio" name="pay" checked={pay === "razorpay"} onChange={() => setPay("razorpay")} />
            <CreditCard className="h-5 w-5 text-primary" />
            <div className="text-sm"><p className="font-semibold">Pay via UPI / Card (Razorpay)</p><p className="text-xs text-muted-foreground">Payments are not set up yet</p></div>
          </label>
          <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 ${pay === "cod" ? "border-primary bg-accent" : ""}`}>
            <input type="radio" name="pay" checked={pay === "cod"} onChange={() => setPay("cod")} />
            <Banknote className="h-5 w-5 text-success" />
            <p className="text-sm font-semibold">Cash on Delivery (COD)</p>
          </label>
        </div>
      </section>

      <BillCard bill={bill} />
      {coupon && bill.couponError && <p className="text-xs text-destructive">Coupon not applied: {bill.couponError}</p>}

      <Button className="h-12 w-full text-base font-bold" disabled={busy} onClick={place}>
        Place Order · {inr(bill.grandTotal)}
      </Button>
    </div>
  );
}
