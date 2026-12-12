import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useRoles } from "@/lib/auth";
import { ADMIN_EMAIL } from "@/lib/constants";
import { inr } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Admin — TiffinBlend" }, { name: "description", content: "Review TiffinBlend kitchen approvals, orders and earnings." }, { property: "og:title", content: "Admin — TiffinBlend" }, { property: "og:description", content: "Review TiffinBlend kitchen approvals, orders and earnings." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: Admin,
});

function Admin() {
  const { user } = Route.useRouteContext();
  const roles = useRoles(user.id);
  const qc = useQueryClient();
  const ok = roles.data?.isAdmin && user.email?.toLowerCase() === ADMIN_EMAIL;
  const [email, setEmail] = useState("");
  const orders = useQuery({
    queryKey: ["admin-orders"], enabled: !!ok,
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("status, grand_total, platform_fee");
      if (error) throw error;
      return data;
    },
  });
  const kitchens = useQuery({
    queryKey: ["admin-kitchens"], enabled: !!ok,
    queryFn: async () => {
      const { data, error } = await supabase.from("kitchens").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  if (!roles.isFetched) return <p className="p-6 text-sm text-muted-foreground">Loading…</p>;
  if (!ok) return <p className="p-8 text-center font-semibold">This page is only for the TiffinBlend admin.</p>;

  const live = orders.data?.filter((o) => o.status !== "Cancelled") ?? [];
  const gross = live.reduce((s, o) => s + o.grand_total, 0);
  const platform = live.filter((o) => o.status === "Delivered").reduce((s, o) => s + o.platform_fee, 0);
  const update = async (id: string, patch: { status?: string; is_open?: boolean }) => {
    const { error } = await supabase.from("kitchens").update(patch).eq("id", id);
    if (error) return void toast.error(error.message);
    if (patch.status) toast.success(patch.status === "approved" ? "Kitchen approved — Approved & Live" : "Kitchen rejected");
    qc.invalidateQueries({ queryKey: ["kitchen-applications"] });
    qc.invalidateQueries({ queryKey: ["my-kitchens"] });
    qc.invalidateQueries({ queryKey: ["admin-kitchens"] });
    qc.invalidateQueries({ queryKey: ["kitchens"] });
  };
  const addDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.rpc("grant_delivery_role", { _email: email });
    if (error) return void toast.error(error.message);
    toast.success("Delivery partner added");
    setEmail("");
  };
  const pending = kitchens.data?.filter((k) => k.status === "pending") ?? [];
  const activeK = kitchens.data?.filter((k) => k.status === "approved") ?? [];

  return (
    <div className="space-y-4 p-4">
      <h1 className="text-xl font-extrabold">Admin Overview</h1>
      <div className="grid grid-cols-3 gap-2">
        {[["Total Orders", String(orders.data?.length ?? 0)], ["Gross Revenue", inr(gross)], ["Platform Earnings", inr(platform)]].map(([l, v]) => (
          <div key={l} className="rounded-2xl border bg-card p-3"><p className="text-[11px] text-muted-foreground">{l}</p><p className="text-lg font-extrabold">{v}</p></div>
        ))}
      </div>
      <section className="space-y-2">
        <h2 className="font-bold">Pending Approval ({pending.length})</h2>
        {pending.length === 0 && <p className="text-sm text-muted-foreground">Nothing waiting.</p>}
        {pending.map((k) => (
          <div key={k.id} className="space-y-1 rounded-2xl border bg-card p-4 text-sm">
            <p className="font-bold">{k.name} <span className="font-normal text-muted-foreground">· {k.area}</span></p>
            <p className="text-xs text-muted-foreground">{k.is_pure_veg ? "Pure Veg" : "Veg & Non-Veg"} · FSSAI {k.fssai_number} · {k.phone}</p>
            <p className="whitespace-pre-wrap text-xs">{k.menu_details}</p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <Button size="sm" variant="outline" onClick={() => update(k.id, { status: "rejected" })}>Reject</Button>
              <Button size="sm" onClick={() => update(k.id, { status: "approved" })}>Approve</Button>
            </div>
          </div>
        ))}
      </section>
      <section className="space-y-2">
        <h2 className="font-bold">Active Kitchens ({activeK.length})</h2>
        {activeK.map((k) => (
          <div key={k.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 rounded-xl border bg-card p-3 text-sm">
            <span className="truncate font-semibold">{k.name} <span className="font-normal text-muted-foreground">· {k.area}</span></span>
            <Switch checked={k.is_open} onCheckedChange={(v) => update(k.id, { is_open: v })} aria-label={`${k.name} open`} />
            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => update(k.id, { status: "rejected" })}>Suspend</Button>
          </div>
        ))}
      </section>
      <form onSubmit={addDelivery} className="space-y-2 rounded-2xl border bg-card p-4">
        <h2 className="font-bold">Add Delivery Partner</h2>
        <Input type="email" required placeholder="Their account email" aria-label="Delivery partner email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Button type="submit" className="w-full">Add</Button>
      </form>
    </div>
  );
}
