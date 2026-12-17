import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
export function useKitchenApproval(userId: string) {
  const qc = useQueryClient();
  const previous = useRef<Record<string, string>>({});
  const query = useQuery({ queryKey: ["kitchen-applications", userId], queryFn: async () => {
    const { data, error } = await supabase.from("kitchens").select("id,name,area,status").eq("owner_id", userId).order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  }, refetchInterval: 15000 });
  useEffect(() => {
    const channel = supabase.channel(`kitchen-approval-${userId}-${crypto.randomUUID()}`).on("postgres_changes", { event: "UPDATE", schema: "public", table: "kitchens", filter: `owner_id=eq.${userId}` }, () => {
      qc.invalidateQueries({ queryKey: ["kitchen-applications", userId] });
      qc.invalidateQueries({ queryKey: ["my-kitchens"] });
    }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [userId, qc]);
  useEffect(() => {
    for (const kitchen of query.data ?? []) {
      const old = previous.current[kitchen.id];
      if (old && old !== kitchen.status) {
        if (kitchen.status === "approved") toast.success(`${kitchen.name}: Approved & Live`);
        if (kitchen.status === "rejected") toast.error(`${kitchen.name}: Rejected`);
      }
      previous.current[kitchen.id] = kitchen.status;
    }
  }, [query.data]);
  return query;
}
