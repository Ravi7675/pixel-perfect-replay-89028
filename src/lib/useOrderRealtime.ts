import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type OrderTrackingRecord = Tables<"orders"> & {
  kitchens: { name: string; phone: string; area: string } | null;
};

export function useOrderRealtime(orderId: string) {
  const queryClient = useQueryClient();

  useEffect(() => {
    let hasSubscribed = false;
    const channel = supabase
      .channel(`order-tracking-${orderId}-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${orderId}` },
        ({ new: row }) => {
          queryClient.setQueryData<OrderTrackingRecord | undefined>(["order", orderId], (current) =>
            current ? { ...current, ...row, kitchens: current.kitchens } : current,
          );
        },
      )
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") return;
        if (hasSubscribed) {
          void queryClient.invalidateQueries({ queryKey: ["order", orderId] });
        }
        hasSubscribed = true;
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [orderId, queryClient]);
}
