import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { AdminPendingBadge } from "@/components/AdminApprovalAlerts";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useRoles } from "@/lib/auth";
import { canReceiveKitchenAlerts } from "@/lib/kitchenAlerts";
import { inr } from "@/lib/pricing";
import { kitchenConfirmationDelayed, useOrderClock } from "@/lib/orderTiming";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { AdminBusinessDashboard } from "@/components/AdminBusinessDashboard";
import { AdminWeeklySummary } from "@/components/AdminWeeklySummary";
import { z } from "zod";

export const Route = createFileRoute("/_authenticated/admin")({
  validateSearch: z.object({ tab: z.string().optional(), after: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Admin — TiffinBlend" },
      {
        name: "description",
        content: "Review TiffinBlend kitchen approvals, orders, customers and earnings.",
      },
      { property: "og:title", content: "Admin — TiffinBlend" },
      {
        property: "og:description",
        content: "Review TiffinBlend kitchen approvals, orders, customers and earnings.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Admin,
});

function Admin() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const tab =
    search.tab === "customers" || search.tab === "orders" || search.tab === "finances"
      ? search.tab
      : "kitchens";
  const after =
    search.after && z.string().uuid().safeParse(search.after).success ? search.after : null;
  const { user } = Route.useRouteContext();
  const now = useOrderClock();
  const roles = useRoles(user.id);
  const qc = useQueryClient();
  const ok = canReceiveKitchenAlerts(user.email, !!roles.data?.isAdmin);
  const [email, setEmail] = useState("");
  const [updating, setUpdating] = useState<string | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | "unsupported"
  >("default");
  useEffect(() => {
    setNotificationPermission("Notification" in window ? Notification.permission : "unsupported");
  }, []);
  const enableNotifications = async () => {
    if (!("Notification" in window)) return;
    const permission = await Notification.requestPermission();
    setNotificationPermission(permission);
    if (permission === "granted") toast.success("Kitchen approval system alerts enabled");
    else toast.info("System alerts are off. In-app kitchen approval alerts remain active.");
  };
  const orders = useQuery({
    queryKey: ["admin-orders"],
    enabled: !!ok,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("id, created_at, kitchen_id, status, grand_total, platform_fee");
      if (error) throw error;
      return data;
    },
  });
  const kitchens = useQuery({
    queryKey: ["admin-kitchens"],
    enabled: !!ok,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("kitchens")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  if (!roles.isFetched) return <p className="p-6 text-sm text-muted-foreground">Loading…</p>;
  if (!ok)
    return (
      <p className="p-8 text-center font-semibold">This page is only for the TiffinBlend admin.</p>
    );

  const live = orders.data?.filter((o) => o.status !== "Cancelled") ?? [];
  const gross = live.reduce((s, o) => s + o.grand_total, 0);
  const platform = live
    .filter((o) => o.status === "Delivered")
    .reduce((s, o) => s + o.platform_fee, 0);
  const delayedOrders =
    orders.data
      ?.filter((o) => kitchenConfirmationDelayed(o, now))
      .sort((a, b) => a.created_at.localeCompare(b.created_at)) ?? [];
  const update = async (id: string, patch: { status?: string; is_open?: boolean }) => {
    setUpdating(id);
    const { error } = await supabase.from("kitchens").update(patch).eq("id", id);
    setUpdating(null);
    if (error) return void toast.error(error.message);
    if (patch.status)
      toast.success(
        patch.status === "approved" ? "Kitchen approved — Approved & Live" : "Kitchen rejected",
      );
    qc.invalidateQueries({ queryKey: ["kitchen-applications"] });
    qc.invalidateQueries({ queryKey: ["my-kitchens"] });
    qc.invalidateQueries({ queryKey: ["admin-kitchens"] });
    qc.invalidateQueries({ queryKey: ["admin-pending-count"] });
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-extrabold">Admin Overview</h1>
        <AdminPendingBadge />
      </div>
      <AdminWeeklySummary />
      <Tabs value={tab} onValueChange={(value) => void navigate({ search: { tab: value } })}>
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1" aria-label="Admin sections">
          <TabsTrigger value="kitchens">Kitchens</TabsTrigger>
          <TabsTrigger value="orders">Orders</TabsTrigger>
          <TabsTrigger value="customers" className="whitespace-normal text-xs">
            Customers &amp; Order History
          </TabsTrigger>
          <TabsTrigger value="finances" className="whitespace-normal text-xs">
            Revenue, Expenses &amp; Net Profit
          </TabsTrigger>
        </TabsList>
        {(tab === "customers" || tab === "finances") && (
          <TabsContent value={tab}>
            <AdminBusinessDashboard
              mode={tab}
              after={after}
              onPage={(cursor) =>
                void navigate({
                  search: { tab: "customers", ...(cursor ? { after: cursor } : {}) },
                })
              }
            />
          </TabsContent>
        )}
        <TabsContent value="kitchens" className="space-y-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={enableNotifications}
            disabled={
              notificationPermission === "granted" || notificationPermission === "unsupported"
            }
          >
            {notificationPermission === "granted"
              ? "Kitchen system alerts enabled"
              : notificationPermission === "unsupported"
                ? "System alerts unavailable in this browser"
                : "Enable kitchen system alerts"}
          </Button>
          <p className="text-xs text-muted-foreground">
            Live in-app alerts work while signed in. System alerts need browser permission and an
            open TiffinBlend tab.
          </p>
          <section
            className="space-y-2 rounded-2xl border border-destructive/30 bg-destructive/5 p-3"
            aria-label="Pending kitchen approvals"
          >
            <h2 className="font-bold text-destructive">Pending Approval ({pending.length})</h2>
            {pending.length === 0 && (
              <p className="text-sm text-muted-foreground">Nothing waiting.</p>
            )}
            {pending.map((k) => (
              <div key={k.id} className="space-y-1 rounded-2xl border bg-card p-4 text-sm">
                <p className="font-bold">
                  {k.name} <span className="font-normal text-muted-foreground">· {k.area}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {k.is_pure_veg ? "Pure Veg" : "Veg & Non-Veg"} · FSSAI {k.fssai_number} ·{" "}
                  {k.phone}
                </p>
                <p className="whitespace-pre-wrap text-xs">{k.menu_details}</p>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Button
                    size="sm"
                    disabled={updating === k.id}
                    variant="outline"
                    onClick={() => update(k.id, { status: "rejected" })}
                  >
                    Reject
                  </Button>
                  <Button
                    size="sm"
                    disabled={updating === k.id}
                    onClick={() => update(k.id, { status: "approved" })}
                  >
                    Approve
                  </Button>
                </div>
              </div>
            ))}
          </section>
          <section className="space-y-2">
            <h2 className="font-bold">Active Kitchens ({activeK.length})</h2>
            {activeK.map((k) => (
              <div
                key={k.id}
                className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 rounded-xl border bg-card p-3 text-sm"
              >
                <span className="truncate font-semibold">
                  {k.name} <span className="font-normal text-muted-foreground">· {k.area}</span>
                </span>
                <Switch
                  checked={k.is_open}
                  onCheckedChange={(v) => update(k.id, { is_open: v })}
                  aria-label={`${k.name} open`}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive"
                  onClick={() => update(k.id, { status: "rejected" })}
                >
                  Suspend
                </Button>
              </div>
            ))}
          </section>
          <form onSubmit={addDelivery} className="space-y-2 rounded-2xl border bg-card p-4">
            <h2 className="font-bold">Add Delivery Partner</h2>
            <Input
              type="email"
              required
              placeholder="Their account email"
              aria-label="Delivery partner email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit" className="w-full">
              Add
            </Button>
          </form>
        </TabsContent>
        <TabsContent value="orders" className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {[
              ["Total Orders", String(orders.data?.length ?? 0)],
              ["Gross Revenue", inr(gross)],
              ["Platform Earnings", inr(platform)],
            ].map(([l, v]) => (
              <div key={l} className="rounded-2xl border bg-card p-3">
                <p className="text-[11px] text-muted-foreground">{l}</p>
                <p className="text-lg font-extrabold">{v}</p>
              </div>
            ))}
          </div>
          <section className="space-y-2" aria-label="Delayed kitchen confirmations">
            <h2 className="font-bold">Delayed Kitchen Confirmation ({delayedOrders.length})</h2>
            {delayedOrders.length === 0 && (
              <p className="text-sm text-muted-foreground">
                No unaccepted orders older than 15 minutes.
              </p>
            )}
            {delayedOrders.map((o) => (
              <div
                key={o.id}
                role="alert"
                className="rounded-2xl border border-destructive bg-destructive/10 p-4 text-sm"
              >
                <p className="font-bold text-destructive">Delayed — Kitchen confirmation pending</p>
                <p className="mt-1 font-semibold">
                  #{o.id.slice(0, 8).toUpperCase()} ·{" "}
                  {kitchens.data?.find((k) => k.id === o.kitchen_id)?.name ?? "Kitchen"}
                </p>
                <p className="text-xs text-muted-foreground">
                  Placed {Math.floor((now.getTime() - new Date(o.created_at).getTime()) / 60000)}{" "}
                  mins ago · {inr(o.grand_total)}
                </p>
              </div>
            ))}
          </section>
          <section className="space-y-2" aria-label="All orders">
            <h2 className="font-bold">Orders</h2>
            {orders.data?.map((order) => (
              <div key={order.id} className="rounded-xl border bg-card p-3 text-sm">
                <p className="font-semibold">
                  #{order.id.slice(0, 8).toUpperCase()} · {order.status}
                </p>
                <p className="text-xs text-muted-foreground">
                  {kitchens.data?.find((kitchen) => kitchen.id === order.kitchen_id)?.name ??
                    "Kitchen"}{" "}
                  · {inr(order.grand_total)}
                </p>
              </div>
            ))}
          </section>
        </TabsContent>
      </Tabs>
    </div>
  );
}
