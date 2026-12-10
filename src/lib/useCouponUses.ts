import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useCouponUses(userId: string | undefined) {
  return useQuery({
    queryKey: ["coupon-uses", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("coupon_uses_left");
      if (error) throw error;
      return data;
    },
  });
}
