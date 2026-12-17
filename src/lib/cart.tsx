import type { BuddyInvite } from "@/lib/homestyle";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type CartLine = { dish_id: string; name: string; price: number; is_veg: boolean; qty: number };
export type Cart = { kitchen_id: string; kitchen_name: string; lines: CartLine[] } | null;

type Ctx = {
  cart: Cart;
  buddyInvite: BuddyInvite | null;
  setBuddyInvite: (invite: BuddyInvite | null) => void;
  sickDay: boolean;
  setSickDay: (value: boolean) => void;
  add: (k: { id: string; name: string }, d: Omit<CartLine, "qty">) => "ok" | "conflict";
  setQty: (dishId: string, qty: number) => void;
  clear: () => void;
  replaceWith: (k: { id: string; name: string }, d: Omit<CartLine, "qty">) => void;
  load: (c: NonNullable<Cart>) => void;
  count: number;
  itemTotal: number;
  note: string;
  setNote: (s: string) => void;
  coupon: string | null;
  setCoupon: (c: string | null) => void;
};

const CartContext = createContext<Ctx | null>(null);
const KEY = "tiffinblend-cart";

export function CartProvider({ children }: { children: ReactNode }) {
  const [buddyInvite, setBuddyInvite] = useState<BuddyInvite | null>(null);
  const [sickDay, setSickDay] = useState(false);
  const [cart, setCart] = useState<Cart>(null);
  const [note, setNote] = useState("");
  const [coupon, setCoupon] = useState<string | null>(null);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setCart(JSON.parse(raw) as Cart);
    } catch {
      /* ignore */
    }
  }, []);
  useEffect(() => {
    if (cart && cart.lines.length) localStorage.setItem(KEY, JSON.stringify(cart));
    else localStorage.removeItem(KEY);
  }, [cart]);

  const add: Ctx["add"] = (k, d) => {
    if (cart && cart.kitchen_id !== k.id && cart.lines.length) return "conflict";
    setCart((c) => {
      const base = c && c.kitchen_id === k.id ? c : { kitchen_id: k.id, kitchen_name: k.name, lines: [] };
      const existing = base.lines.find((l) => l.dish_id === d.dish_id);
      const lines = existing
        ? base.lines.map((l) => (l.dish_id === d.dish_id ? { ...l, qty: l.qty + 1 } : l))
        : [...base.lines, { ...d, qty: 1 }];
      return { ...base, lines };
    });
    return "ok";
  };
  const setQty = (dishId: string, qty: number) =>
    setCart((c) => {
      if (!c) return c;
      const lines = c.lines.map((l) => (l.dish_id === dishId ? { ...l, qty } : l)).filter((l) => l.qty > 0);
      return lines.length ? { ...c, lines } : null;
    });
  const clear = () => {
    setCart(null);
    setBuddyInvite(null);
    setNote("");
    setCoupon(null);
  };
  const replaceWith: Ctx["replaceWith"] = (k, d) =>
    setCart({ kitchen_id: k.id, kitchen_name: k.name, lines: [{ ...d, qty: 1 }] });
  const count = cart?.lines.reduce((s, l) => s + l.qty, 0) ?? 0;
  const itemTotal = cart?.lines.reduce((s, l) => s + l.qty * l.price, 0) ?? 0;
  return (
    <CartContext.Provider value={{ cart, buddyInvite, setBuddyInvite, sickDay, setSickDay, load: (c) => setCart(c), add, setQty, clear, replaceWith, count, itemTotal, note, setNote, coupon, setCoupon }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const c = useContext(CartContext);
  if (!c) throw new Error("useCart outside provider");
  return c;
}
