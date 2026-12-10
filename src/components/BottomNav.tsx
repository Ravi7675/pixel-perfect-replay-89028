import { Link } from "@tanstack/react-router";
import { Home, ShoppingBag, ReceiptText, User } from "lucide-react";
import { useCart } from "@/lib/cart";

export function BottomNav() {
  const { count } = useCart();
  const item = "flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-muted-foreground";
  const active = { className: "text-primary" };
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 backdrop-blur">
      <div className="mx-auto flex max-w-md">
        <Link to="/" className={item} activeProps={active} activeOptions={{ exact: true }}>
          <Home className="h-5 w-5" /> Home
        </Link>
        <Link to="/cart" className={`${item} relative`} activeProps={active}>
          <ShoppingBag className="h-5 w-5" /> Cart
          {count > 0 && (
            <span className="absolute right-1/2 top-1 translate-x-4 rounded-full bg-primary px-1.5 text-[10px] text-primary-foreground">
              {count}
            </span>
          )}
        </Link>
        <Link to="/orders" className={item} activeProps={active}>
          <ReceiptText className="h-5 w-5" /> Orders
        </Link>
        <Link to="/account" className={item} activeProps={active}>
          <User className="h-5 w-5" /> Account
        </Link>
      </div>
    </nav>
  );
}
