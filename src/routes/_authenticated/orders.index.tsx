import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { inr } from "@/lib/pricing";
import type { OrderItem } from "@/lib/constants";

export const Route = createFileRoute("/_authenticated/orders/")({
  head: () => ({ meta: [{ title: "My Orders — TiffinBlend" }, { name: "description", content: "View your current and past TiffinBlend meal orders." }, { property: "og:title", content: "My Orders — TiffinBlend" }, { property: "og:description", content: "View your current and past TiffinBlend meal orders." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: Orders,
});

function Orders() {
  const { user } = Route.useRouteContext();
  const q = useQuery({
    queryKey: ["my-orders", user.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("*, kitchens(name)").eq("user_id", user.id).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  return (
    <div className="space-y-3 p-4">
      <h1 className="text-xl font-extrabold">My Orders</h1>
      {q.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {q.data?.length === 0 && <p className="text-sm text-muted-foreground">No orders yet. <Link to="/" className="text-primary">Order something tasty</Link></p>}
      {q.data?.map((o) => {
        const items = o.items as unknown as OrderItem[];
        return (
          <Link key={o.id} to="/orders/$id" params={{ id: o.id }} className="block rounded-2xl border bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate font-bold">{o.kitchens?.name}</p>
              <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">{o.status}</span>
            </div>
            <p className="mt-1 truncate text-xs text-muted-foreground">{items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</p>
            <p className="mt-1 text-sm font-semibold">{inr(o.grand_total)} · {new Date(o.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>
          </Link>
        );
      })}
    </div>
  );
}
