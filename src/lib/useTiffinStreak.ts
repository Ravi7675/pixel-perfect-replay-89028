import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
export function useTiffinStreak(userId: string | undefined) {
  return useQuery({ queryKey: ["tiffin-streak", userId], enabled: !!userId, refetchInterval: 30000, queryFn: async () => {
    const { data, error } = await supabase.rpc("my_tiffin_streak");
    if (error) throw error;
    return data;
  } });
}
