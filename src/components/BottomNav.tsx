import { Link } from "@tanstack/react-router";
import { Home, ShoppingBag, ReceiptText, User } from "lucide-react";
import { useCart } from "@/lib/cart";

export function BottomNav() {
  const { count } = useCart();
  const item = "relative flex min-w-0 flex-col items-center justify-center gap-1 px-1 py-2 text-xs leading-4 font-medium text-muted-foreground";
  const active = { className: "text-accent-foreground font-bold" };
  return (
    <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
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

export function DesktopNav() {
  const { count } = useCart();
  const item = "rounded-xl px-4 py-2.5 text-sm font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-ring";
  const active = { className: "bg-accent text-accent-foreground" };
  return (
    <header className="sticky top-0 z-40 hidden h-20 items-center justify-between gap-6 border-b border-border bg-card/95 px-6 backdrop-blur md:flex lg:px-8">
      <Link to="/" className="text-xl font-extrabold tracking-tight text-foreground">TiffinBlend<span className="ml-2 text-xs font-medium text-muted-foreground">Home-style, delivered.</span></Link>
      <nav aria-label="Desktop navigation" className="flex shrink-0 items-center gap-1">
        <Link to="/" className={item} activeProps={active} activeOptions={{ exact: true }}>Home</Link>
        <Link to="/cart" className={item} activeProps={active}>Cart{count > 0 && <span className="ml-2 rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">{count > 99 ? "99+" : count}</span>}</Link>
        <Link to="/orders" className={item} activeProps={active}>Orders</Link>
        <Link to="/account" className={item} activeProps={active}>Account</Link>
      </nav>
    </header>
  );
}
