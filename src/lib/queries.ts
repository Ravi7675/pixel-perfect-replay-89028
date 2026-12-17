import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const kitchensQuery = () =>
  queryOptions({
    queryKey: ["kitchens", "public"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("kitchens")
        .select("*, dishes(id, name, description, price, is_veg, in_stock, image_url)")
        .eq("status", "approved")
        .order("rating", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

export const kitchenQuery = (id: string) =>
  queryOptions({
    queryKey: ["kitchen", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("kitchens").select("*, dishes(*)").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
