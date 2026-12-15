import { Link } from "@tanstack/react-router";
import { Home, ShoppingBag, ReceiptText, User } from "lucide-react";
import { useCart } from "@/lib/cart";

export function BottomNav() {
  const { count } = useCart();
  const item = "relative flex min-w-0 flex-col items-center justify-center gap-1 px-1 py-2 text-xs leading-4 font-medium text-muted-foreground";
  const active = { className: "text-accent-foreground font-bold" };
  return (
    <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <div className="mx-auto grid h-16 max-w-md grid-cols-4">
        <Link to="/" className={item} activeProps={active} activeOptions={{ exact: true }}>
          <Home className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">Home</span>
        </Link>
        <Link to="/cart" className={item} activeProps={active}>
          <span className="relative flex h-5 w-5 shrink-0 items-center justify-center">
            <ShoppingBag className="h-5 w-5 shrink-0" aria-hidden="true" />
            {count > 0 && (
              <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] leading-none text-primary-foreground">
                {count > 99 ? "99+" : count}
              </span>
            )}
          </span>
          <span className="whitespace-nowrap">Cart</span>
        </Link>
        <Link to="/orders" className={item} activeProps={active}>
          <ReceiptText className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">Orders</span>
        </Link>
        <Link to="/account" className={item} activeProps={active}>
          <User className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">Account</span>
        </Link>
      </div>
    </nav>
  );
}
