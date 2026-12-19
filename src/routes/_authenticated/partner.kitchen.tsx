import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { KitchenApprovalBadge } from "@/components/KitchenApprovalBadge";
import { useKitchenApproval } from "@/lib/useKitchenApproval";
import { useRoles } from "@/lib/auth";
import { inr } from "@/lib/pricing";
import type { OrderItem } from "@/lib/constants";
import { VegMark } from "@/components/VegMark";
import { FoodImage } from "@/components/FoodImage";
import { uploadDishPhoto } from "@/lib/dishPhotos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScheduledBadge } from "@/components/ScheduledBadge";
import { kitchenConfirmationDelayed, PREP_TIMES, useOrderClock } from "@/lib/orderTiming";
import { GATE_DROP_NOTE } from "@/lib/orderPreferences";

export const Route = createFileRoute("/_authenticated/partner/kitchen")({
  head: () => ({ meta: [{ title: "Kitchen Partner — TiffinBlend" }, { name: "description", content: "Manage TiffinBlend kitchen orders, scheduled meals and menu." }, { property: "og:title", content: "Kitchen Partner — TiffinBlend" }, { property: "og:description", content: "Manage TiffinBlend kitchen orders, scheduled meals and menu." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: KitchenPartner,
});

const NEXT: Record<string, string> = { Placed: "Preparing", Preparing: "Out for Delivery" };

function KitchenPartner() {
  const { user } = Route.useRouteContext();
  const now = useOrderClock();
  const roles = useRoles(user.id);
  const applications = useKitchenApproval(user.id);
  const qc = useQueryClient();
  const [prepTimes, setPrepTimes] = useState<Record<string, number>>({});
  const [advancing, setAdvancing] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const kitchens = useQuery({
    queryKey: ["my-kitchens", user.id, roles.data?.isAdmin],
    enabled: roles.isFetched,
    queryFn: async () => {
      let q = supabase.from("kitchens").select("*").eq("status", "approved").order("name");
      if (!roles.data?.isAdmin) q = q.eq("owner_id", user.id);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });
  useEffect(() => {
    const first = kitchens.data?.[0];
    if (!sel && first) setSel(first.id);
  }, [kitchens.data, sel]);
  const k = kitchens.data?.find((x) => x.id === sel);

  const orders = useQuery({
    queryKey: ["kitchen-orders", sel],
    enabled: !!sel,
    refetchInterval: 8000,
    queryFn: async () => {
      if (!sel) return [];
      const { data, error } = await supabase.from("orders").select("*").eq("kitchen_id", sel).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const seenOrderIds = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
      void Notification.requestPermission().catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!sel) return;
    seenOrderIds.current = null;
    const channel = supabase
      .channel(`kitchen-orders-${sel}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "orders", filter: `kitchen_id=eq.${sel}` },
        () => {
          void qc.invalidateQueries({ queryKey: ["kitchen-orders", sel] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [sel, qc]);

  useEffect(() => {
    if (!orders.data) return;
    if (seenOrderIds.current === null) {
      seenOrderIds.current = new Set(orders.data.map((o) => o.id));
      return;
    }
    const freshOrders = orders.data.filter((o) => !seenOrderIds.current!.has(o.id));
    if (freshOrders.length === 0) return;

    for (const o of freshOrders) {
      seenOrderIds.current.add(o.id);
      const title = "🔔 Hurry! You received an Order";
      const body = `New order #${o.id.slice(0, 6).toUpperCase()} for ${inr(o.total)} — tap to prepare now!`;
      toast.success(`${title} (${inr(o.total)})`, { duration: 12000 });
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
        try {
          new Notification(title, { body, tag: `order-${o.id}` });
        } catch {
          /* ignore mobile browser restriction */
        }
      }
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        [880, 1108.73, 1318.51].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "triangle";
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(0.25, ctx.currentTime + idx * 0.18);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.18 + 0.35);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(ctx.currentTime + idx * 0.18);
          osc.stop(ctx.currentTime + idx * 0.18 + 0.36);
        });
      }
    } catch {
      /* audio requires prior user tap in some browsers */
    }
  }, [orders.data]);

  const dishes = useQuery({
    queryKey: ["kitchen-dishes", sel],
    enabled: !!sel,
    queryFn: async () => {
      if (!sel) return [];
      const { data, error } = await supabase.from("dishes").select("*").eq("kitchen_id", sel).order("created_at");
      if (error) throw error;
      return data;
    },
  });
  const [nd, setNd] = useState({ name: "", description: "", price: "", veg: true, image: "" });
  const [uploading, setUploading] = useState<string | null>(null);

  if (kitchens.isLoading || !roles.isFetched) return <p className="p-6 text-sm text-muted-foreground">Loading…</p>;
  if (!kitchens.data?.length) {
    return (
      <div className="p-8 text-center">
        {applications.data?.map(a => <div key={a.id} className="mb-3"><h2 className="font-bold">{a.name}</h2><KitchenApprovalBadge status={a.status} /></div>)}
        <p className="font-semibold">No approved kitchen yet</p>
        <p className="mt-1 text-sm text-muted-foreground">Register your kitchen. Once the admin approves it, you can manage it here.</p>
        <Button asChild className="mt-4"><Link to="/partner/register">Register Your Kitchen</Link></Button>
      </div>
    );
  }

  const toggleOpen = async (v: boolean) => {
    if (!k) return;
    const { error } = await supabase.from("kitchens").update({ is_open: v }).eq("id", k.id);
    if (error) return void toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["my-kitchens"] });
    qc.invalidateQueries({ queryKey: ["kitchens"] });
  };
  const advance = async (id: string, status: string) => {
    setAdvancing(id);
    try {
      const { error } = await supabase.rpc("update_order_status_v2", { _order_id: id, _status: status, _prep_time_mins: prepTimes[id] ?? 20 });
      if (error) return void toast.error(error.message);
      qc.invalidateQueries({ queryKey: ["kitchen-orders", sel] });
      qc.invalidateQueries({ queryKey: ["order", id] });
    } catch { toast.error("Could not update order. Please try again."); } finally { setAdvancing(null); }
  };
  const updateDish = async (id: string, patch: { in_stock?: boolean; price?: number; image_url?: string | null }) => {
    const { error } = await supabase.from("dishes").update(patch).eq("id", id);
    if (error) return void toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["kitchen-dishes", sel] });
  };

  const deleteDish = async (id: string, name: string) => {
    if (!window.confirm(`Delete "${name}" permanently from your menu?`)) return;
    const { error } = await supabase.from("dishes").delete().eq("id", id);
    if (error) {
      return void toast.error("Cannot delete a dish linked to past orders—keep it toggled Out of Stock instead.");
    }
    toast.success(`"${name}" deleted`);
    qc.invalidateQueries({ queryKey: ["kitchen-dishes", sel] });
  };

  const addDish = async (e: React.FormEvent) => {
    e.preventDefault();
    const price = parseInt(nd.price, 10);
    if (!sel || !price || price < 1) return void toast.error("Enter a valid price");
    const { error } = await supabase.from("dishes").insert({ kitchen_id: sel, name: nd.name, description: nd.description, price, is_veg: nd.veg, image_url: nd.image.trim() || null });
    if (error) return void toast.error(error.message);
    setNd({ name: "", description: "", price: "", veg: true, image: "" });
    qc.invalidateQueries({ queryKey: ["kitchen-dishes", sel] });
  };

  const upload = async (file: File | undefined, target: string, onDone: (url: string) => void) => {
    if (!file || !user) return;
    if (!file.type.startsWith("image/")) return void toast.error("Please choose a photo");
    setUploading(target);
    try { onDone(await uploadDishPhoto(user.id, file)); toast.success("Photo uploaded"); }
    catch { toast.error("Photo upload failed"); }
    finally { setUploading(null); }
  };

  const delivered = orders.data?.filter((o) => o.status === "Delivered") ?? [];
  const earnings = delivered.reduce((s, o) => s + o.item_total - o.discount, 0);
  const active = orders.data?.filter((o) => o.status !== "Delivered" && o.status !== "Cancelled") ?? [];

  return (
    <div className="space-y-4 p-4">
      <h1 className="text-xl font-extrabold">Kitchen Partner</h1>
      {k && <KitchenApprovalBadge status={k.status} />}
      {applications.data?.filter(a => a.status !== "approved").map(a => <div key={a.id}><p className="text-sm font-semibold">{a.name}</p><KitchenApprovalBadge status={a.status} /></div>)}
      <select aria-label="Select kitchen" value={sel ?? ""} onChange={(e) => setSel(e.target.value)} className="h-10 w-full rounded-md border bg-card px-3 text-sm font-semibold">
        {kitchens.data.map((x) => <option key={x.id} value={x.id}>{x.name} · {x.area}</option>)}
      </select>
      {k && (
        <div className="flex items-center justify-between rounded-2xl border bg-card p-4">
          <div><p className="font-bold">{k.is_open ? "Open for orders" : "Closed"}</p><p className="text-xs text-muted-foreground">Customers can't add items while closed</p></div>
          <Switch checked={k.is_open} onCheckedChange={toggleOpen} aria-label="Kitchen open" />
        </div>
      )}
      <Tabs defaultValue="orders">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="orders">Orders ({active.length})</TabsTrigger>
          <TabsTrigger value="menu">Menu</TabsTrigger>
          <TabsTrigger value="earnings">Earnings</TabsTrigger>
        </TabsList>
        <TabsContent value="orders" className="space-y-3">
          {active.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No active orders.</p>}
          {active.map((o) => {
            const items = o.items as unknown as OrderItem[];
            const next = NEXT[o.status];
            const delayed = kitchenConfirmationDelayed(o, now);
            return (
              <div key={o.id} className={`space-y-2 rounded-2xl border p-4 text-sm ${delayed ? "border-destructive bg-destructive/10" : "bg-card"}`}>
                <div className="flex justify-between"><span className="font-bold">#{o.id.slice(0, 8).toUpperCase()}</span><span className={`rounded-full px-2 text-xs font-semibold ${delayed ? "bg-destructive text-destructive-foreground" : "bg-accent text-accent-foreground"}`}>{delayed ? "Delayed — confirmation pending" : o.status}</span></div>
                <ScheduledBadge date={o.scheduled_date} slot={o.meal_slot} time={o.scheduled_time} />
                {o.gate_drop && <p className="text-xs font-semibold">Gate Drop: {GATE_DROP_NOTE}</p>}
                <p>{items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</p>
                {o.cooking_instructions && <p className="rounded-md bg-muted p-2 text-xs">🍳 {o.cooking_instructions}</p>}
                <p className="text-xs text-muted-foreground">{o.customer_name} · {inr(o.grand_total)} · {o.payment_method === "cod" ? "COD" : "Paid"}</p>
                {o.status === "Placed" && <div className="space-y-1"><label htmlFor={`prep-${o.id}`} className="text-xs font-semibold">Preparation time</label><select id={`prep-${o.id}`} value={prepTimes[o.id] ?? 20} onChange={(e) => setPrepTimes((current) => ({ ...current, [o.id]: Number(e.target.value) }))} className="h-10 w-full rounded-md border bg-card px-2">{PREP_TIMES.map((minutes) => <option key={minutes} value={minutes}>{minutes} mins</option>)}</select></div>}
                {o.status === "Preparing" && <p className="text-xs font-semibold">Preparation estimate: {o.prep_time_mins} mins</p>}
                {next && <Button size="sm" className="w-full" disabled={advancing === o.id} onClick={() => advance(o.id, next)}>{advancing === o.id ? "Updating…" : `Mark ${next}`}</Button>}
              </div>
            );
          })}
        </TabsContent>
        <TabsContent value="menu" className="space-y-3">
          {dishes.data?.map((d) => (
            <div key={d.id} className="space-y-2 rounded-xl border bg-card p-3">
              <div className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto_auto] items-center gap-2">
                <FoodImage src={d.image_url} alt={d.name} className="h-12 w-12 rounded-lg" />
                <div className="flex min-w-0 items-center gap-2"><VegMark veg={d.is_veg} /><span className="truncate text-sm font-semibold">{d.name}</span></div>
                <Input aria-label={`Price of ${d.name}`} type="number" defaultValue={d.price} className="h-8 w-20" onBlur={(e) => { const p = parseInt(e.target.value, 10); if (p > 0 && p !== d.price) updateDish(d.id, { price: p }); }} />
                <Switch checked={d.in_stock} onCheckedChange={(v) => updateDish(d.id, { in_stock: v })} aria-label={`${d.name} in stock`} />
                <button type="button" aria-label={`Delete ${d.name}`} onClick={() => deleteDish(d.id, d.name)} className="p-1 text-destructive hover:opacity-80">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="flex gap-2">
                <Input key={d.image_url ?? ""} aria-label={`Photo link for ${d.name}`} placeholder="Paste photo link" defaultValue={d.image_url ?? ""} className="h-8 text-xs" onBlur={(e) => { const v = e.target.value.trim() || null; if (v !== d.image_url) updateDish(d.id, { image_url: v }); }} />
                <label className="flex h-8 shrink-0 cursor-pointer items-center rounded-md border px-3 text-xs font-semibold">
                  {uploading === d.id ? "Uploading…" : "Upload"}
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => upload(e.target.files?.[0], d.id, (url) => updateDish(d.id, { image_url: url }))} />
                </label>
              </div>
            </div>
          ))}
          <form onSubmit={addDish} className="space-y-2 rounded-2xl border bg-card p-4">
            <p className="font-bold">Add / Edit Dish</p>
            <Input placeholder="Dish name" aria-label="Dish name" required value={nd.name} onChange={(e) => setNd({ ...nd, name: e.target.value })} />
            <Input placeholder="Short description" aria-label="Description" value={nd.description} onChange={(e) => setNd({ ...nd, description: e.target.value })} />
            <div className="flex items-center gap-2">
              <FoodImage src={nd.image || null} alt="New dish photo preview" className="h-10 w-10 shrink-0 rounded-md" />
              <Input placeholder="Photo link (optional)" aria-label="Photo link" value={nd.image} onChange={(e) => setNd({ ...nd, image: e.target.value })} />
              <label className="flex h-9 shrink-0 cursor-pointer items-center rounded-md border px-3 text-xs font-semibold">
                {uploading === "new" ? "Uploading…" : "Upload"}
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => upload(e.target.files?.[0], "new", (url) => setNd((n) => ({ ...n, image: url })))} />
              </label>
            </div>
            <p className="text-xs text-muted-foreground">No photo? We'll show a standard food picture.</p>
            <div className="flex gap-2">
              <Input placeholder="Price ₹" aria-label="Price" type="number" required value={nd.price} onChange={(e) => setNd({ ...nd, price: e.target.value })} />
              <select aria-label="Veg or non-veg" value={nd.veg ? "veg" : "nonveg"} onChange={(e) => setNd({ ...nd, veg: e.target.value === "veg" })} className="h-10 rounded-md border bg-background px-2 text-sm"><option value="veg">Veg</option><option value="nonveg">Non-Veg</option></select>
            </div>
            <Button type="submit" className="w-full">Add Dish</Button>
          </form>
        </TabsContent>
        <TabsContent value="earnings">
          <div className="rounded-2xl border bg-card p-5">
            <p className="text-sm text-muted-foreground">Total earnings (delivered orders)</p>
            <p className="text-3xl font-extrabold">{inr(earnings)}</p>
            <p className="mt-1 text-xs text-success">0% commission — introductory offer</p>
            <p className="mt-3 text-sm">{delivered.length} delivered orders</p>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}







      
