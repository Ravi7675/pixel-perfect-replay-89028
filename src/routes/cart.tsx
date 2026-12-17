import { GateBuddyCard } from "@/components/GateBuddyCard";
import { FoodImage } from "@/components/FoodImage";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Tag, X } from "lucide-react";
import { useCart } from "@/lib/cart";
import { useUser } from "@/lib/auth";
import { useCouponUses } from "@/lib/useCouponUses";
import { computeBill, COUPON_CODE, FREE_DELIVERY_MIN, inr } from "@/lib/pricing";
import { VegMark } from "@/components/VegMark";
import { BillCard } from "@/components/BillCard";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { appendPreference, HOMESTYLE_PREFERENCES } from "@/lib/orderPreferences";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: "Your Cart — TiffinBlend" },
      { name: "description", content: "Review your tiffin order, apply offers and see your bill." },
      { property: "og:title", content: "Your Cart — TiffinBlend" },
      { property: "og:description", content: "Review your tiffin order." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const { cart, setQty, itemTotal, note, setNote, coupon, setCoupon } = useCart();
  const { user } = useUser();
  const uses = useCouponUses(user?.id);
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const bill = computeBill(itemTotal, coupon, user ? (uses.data ?? 0) : 2);

  if (!cart) {
    return (
      <div className="flex flex-col items-center px-6 pt-24 text-center">
        <FoodImage src={null} alt="Home-style tiffin dishes" className="h-44 w-full max-w-xs rounded-2xl" />
        <h1 className="mt-4 text-xl font-bold">Your cart is empty</h1>
        <p className="mt-1 text-sm text-muted-foreground">Add tasty tiffins from a kitchen near you.</p>
        <Button asChild className="mt-6"><Link to="/">Browse kitchens</Link></Button>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4">
      <h1 className="text-xl font-extrabold">Cart · {cart.kitchen_name}</h1>

      <div className="rounded-2xl border bg-card p-4">
        {bill.moreForFreeDelivery > 0 ? (
          <p className="text-sm font-semibold">Add {inr(bill.moreForFreeDelivery)} more for FREE Delivery!</p>
        ) : (
          <p className="text-sm font-semibold text-success">Yay! You get FREE Delivery 🎉</p>
        )}
        <Progress value={Math.min(100, (itemTotal / FREE_DELIVERY_MIN) * 100)} className="mt-2 h-2" />
      </div>

      <ul className="divide-y rounded-2xl border bg-card px-4">
        {cart.lines.map((l) => (
          <li key={l.dish_id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 py-3">
            <div className="flex min-w-0 items-center gap-2">
              <VegMark veg={l.is_veg} />
              <span className="truncate text-sm font-medium">{l.name}</span>
            </div>
            <div className="flex items-center rounded-lg border border-primary font-bold text-primary">
              <button className="px-2.5 py-1" aria-label={`Remove one ${l.name}`} onClick={() => setQty(l.dish_id, l.qty - 1)}>−</button>
              <span className="w-5 text-center text-sm">{l.qty}</span>
              <button className="px-2.5 py-1" aria-label={`Add one more ${l.name}`} onClick={() => setQty(l.dish_id, l.qty + 1)}>+</button>
            </div>
            <span className="w-14 text-right text-sm font-semibold">{inr(l.price * l.qty)}</span>
          </li>
        ))}
      </ul>

      <div className="rounded-2xl border bg-card p-4">
        <label htmlFor="cooking" className="text-sm font-bold">Cooking Instructions</label>
        <div className="mt-2 flex flex-wrap gap-2">
          {HOMESTYLE_PREFERENCES.map((preference) => (
            <Button key={preference} type="button" size="sm" variant="outline" className="h-8 rounded-full text-xs" onClick={() => setNote(appendPreference(note, preference))}>{preference}</Button>
          ))}
        </div>
        <Textarea id="cooking" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="e.g. Less spicy, no onion" className="mt-2" />
      </div>

      <div className="rounded-2xl border bg-card p-4">
        <p className="flex items-center gap-2 text-sm font-bold"><Tag className="h-4 w-4 text-primary" /> Offers</p>
        {coupon ? (
          <div className="mt-2 flex items-center justify-between rounded-lg bg-accent px-3 py-2">
            <div>
              <p className="text-sm font-bold">{coupon.toUpperCase()}</p>
              {bill.couponError ? (
                <p className="text-xs text-destructive">{bill.couponError}</p>
              ) : (
                <p className="text-xs text-success">You save {inr(bill.discount)}</p>
              )}
            </div>
            <button aria-label="Remove coupon" onClick={() => setCoupon(null)}><X className="h-4 w-4" /></button>
          </div>
        ) : (
          <>
            <div className="mt-2 flex gap-2">
              <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Enter coupon code" aria-label="Coupon code" />
              <Button variant="outline" onClick={() => { const c = code.trim().toUpperCase(); if (!c) return; if (c === COUPON_CODE && user && (uses.data ?? 0) <= 0) { setCoupon(null); return void toast.error("TIFFIN50 is valid only on your first 2 orders"); } setCoupon(c); }}>Apply</Button>
            </div>
            {(!user || (uses.data ?? 0) > 0) && itemTotal >= 129 && <Button variant="outline" onClick={() => setCoupon(COUPON_CODE)} className="mt-2 h-auto w-full flex-col items-start whitespace-normal border-dashed px-3 py-2 text-left">
              <p className="text-sm font-bold text-primary">{COUPON_CODE}</p>
              <p className="text-xs text-muted-foreground">Welcome offer: 50% off up to ₹60 on orders above ₹129. First 2 orders.</p>
            </Button>}
          </>
        )}
      </div>

      <GateBuddyCard kitchenId={cart.kitchen_id} kitchenName={cart.kitchen_name} />
      <BillCard bill={bill} />

      <Button className="h-12 w-full text-base font-bold" onClick={() => navigate({ to: user ? "/checkout" : "/auth" })}>
        {user ? `Proceed to Checkout · ${inr(bill.grandTotal)}` : "Sign in to Checkout"}
      </Button>
    </div>
  );
}
