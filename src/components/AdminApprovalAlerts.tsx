import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useRoles, useUser } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { canReceiveKitchenAlerts, pendingKitchenAlert } from "@/lib/kitchenAlerts";

const AdminApprovalContext = createContext<{ count: number | null }>({ count: null });
export const useAdminPendingCount = () => useContext(AdminApprovalContext).count;

export function AdminApprovalAlerts({ children }: { children: ReactNode }) {
  const { user } = useUser();
  const roles = useRoles(user?.id);
  const allowed = canReceiveKitchenAlerts(user?.email, roles.data?.isAdmin ?? false);
  const qc = useQueryClient();
  const seen = useRef(new Set<string>());
  const pending = useQuery({
    queryKey: ["admin-pending-count", user?.id], enabled: allowed,
    queryFn: async () => {
      const { count, error } = await supabase.from("kitchens").select("id", { count: "exact", head: true }).eq("status", "pending");
      if (error) throw error;
      return count ?? 0;
    },
  });

  useEffect(() => {
    seen.current.clear();
    if (!allowed || !user) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let subscribed = false;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void qc.invalidateQueries({ queryKey: ["admin-pending-count", user.id] });
        void qc.invalidateQueries({ queryKey: ["admin-kitchens"] });
      }, 150);
    };
    const channel = supabase.channel(`admin-kitchen-alerts-${user.id}-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "kitchens", filter: "status=eq.pending" }, ({ new: row }) => {
        refresh();
        const alert = pendingKitchenAlert(row);
        if (!alert || seen.current.has(alert.id)) return;
        seen.current.add(alert.id);
        toast(alert.message, { duration: 8000 });
        if ("Notification" in window && Notification.permission === "granted") {
          try { new Notification(alert.message, { tag: `kitchen-${alert.id}`, icon: "/favicon.svg" }); }
          catch { /* The in-app toast remains available when system alerts are unsupported. */ }
        }
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "kitchens", filter: "status=eq.pending" }, refresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "kitchens", filter: "status=eq.approved" }, refresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "kitchens", filter: "status=eq.rejected" }, refresh)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          const state = qc.getQueryState(["admin-pending-count", user.id]);
          if (subscribed || !state || Date.now() - state.dataUpdatedAt > 10000) refresh();
          subscribed = true;
        }
      });
    return () => { clearTimeout(timer); void supabase.removeChannel(channel); };
  }, [allowed, user?.id, qc]);

  return <AdminApprovalContext.Provider value={{ count: allowed ? pending.data ?? null : null }}>{children}</AdminApprovalContext.Provider>;
}

export function AdminPendingBadge() {
  const count = useAdminPendingCount();
  if (count === null) return null;
  return <span role="status" className="inline-flex shrink-0 whitespace-nowrap rounded-full bg-destructive px-2 py-1 text-[11px] font-bold text-destructive-foreground">Pending ({count})</span>;
}