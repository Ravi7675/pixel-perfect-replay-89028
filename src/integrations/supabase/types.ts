export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      admin_expenses: {
        Row: {
          amount: number
          category: string
          created_at: string
          created_by: string
          description: string
          expense_date: string
          id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category: string
          created_at?: string
          created_by?: string
          description: string
          expense_date?: string
          id?: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          created_by?: string
          description?: string
          expense_date?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_expenses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_weekly_summaries: {
        Row: {
          attempt_id: string
          error_message: string | null
          gateway_log_id: string | null
          generated_at: string | null
          metrics: NonNullable<Json>
          model: string
          status: string
          summary: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          attempt_id?: string
          error_message?: string | null
          gateway_log_id?: string | null
          generated_at?: string | null
          metrics?: NonNullable<Json>
          model?: string
          status: string
          summary?: string
          week_start: string
        }
        Update: {
          attempt_id?: string
          error_message?: string | null
          gateway_log_id?: string | null
          generated_at?: string | null
          metrics?: NonNullable<Json>
          model?: string
          status?: string
          summary?: string
          week_start?: string
        }
        Relationships: []
      }
      dishes: {
        Row: {
          created_at: string
          description: string
          id: string
          image_url: string | null
          in_stock: boolean
          is_veg: boolean
          kitchen_id: string
          name: string
          price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          image_url?: string | null
          in_stock?: boolean
          is_veg?: boolean
          kitchen_id: string
          name: string
          price: number
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          image_url?: string | null
          in_stock?: boolean
          is_veg?: boolean
          kitchen_id?: string
          name?: string
          price?: number
        }
        Relationships: [
          {
            foreignKeyName: "dishes_kitchen_id_fkey"
            columns: ["kitchen_id"]
            isOneToOne: false
            referencedRelation: "kitchens"
            referencedColumns: ["id"]
          },
        ]
      }
      doorsteps: {
        Row: {
          address: string
          area: string
          created_at: string
          id: string
          label: string
          landmark: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address: string
          area?: string
          created_at?: string
          id?: string
          label?: string
          landmark?: string
          user_id: string
        }
        Update: {
          address?: string
          area?: string
          created_at?: string
          id?: string
          label?: string
          landmark?: string
          user_id?: string
        }
        Relationships: []
      }
      geocoding_cache: {
        Row: {
          cache_key: string
          expires_at: string
          response: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          cache_key: string
          expires_at: string
          response: NonNullable<Json>
        }
        Update: {
          cache_key?: string
          expires_at?: string
          response?: NonNullable<Json>
        }
        Relationships: []
      }
      geocoding_provider_state: {
        Row: {
          available_after: string
          id: boolean
          lease: string | null
        }
        ComputedFields: never
        Insert: {
          available_after?: string
          id?: boolean
          lease?: string | null
        }
        Update: {
          available_after?: string
          id?: boolean
          lease?: string | null
        }
        Relationships: []
      }
      kitchens: {
        Row: {
          area: string
          created_at: string
          cuisine: string
          emoji: string
          fssai_number: string
          id: string
          image_url: string | null
          is_open: boolean
          is_pure_veg: boolean
          menu_details: string
          name: string
          owner_id: string | null
          phone: string
          prep_time_mins: number
          rating: number
          status: string
        }
        ComputedFields: never
        Insert: {
          area: string
          created_at?: string
          cuisine?: string
          emoji?: string
          fssai_number?: string
          id?: string
          image_url?: string | null
          is_open?: boolean
          is_pure_veg?: boolean
          menu_details?: string
          name: string
          owner_id?: string | null
          phone?: string
          prep_time_mins?: number
          rating?: number
          status?: string
        }
        Update: {
          area?: string
          created_at?: string
          cuisine?: string
          emoji?: string
          fssai_number?: string
          id?: string
          image_url?: string | null
          is_open?: boolean
          is_pure_veg?: boolean
          menu_details?: string
          name?: string
          owner_id?: string | null
          phone?: string
          prep_time_mins?: number
          rating?: number
          status?: string
        }
        Relationships: []
      }
      orders: {
        Row: {
          buddy_order_id: string | null
          cod_handling_fee: number
          cooking_instructions: string
          coupon_code: string | null
          created_at: string
          customer_name: string
          customer_phone: string
          delivered_at: string | null
          delivery_address: string
          delivery_fee: number
          delivery_instructions: string
          discount: number
          friday_reward: string | null
          gate_drop: boolean
          grand_total: number
          id: string
          item_total: number
          items: NonNullable<Json>
          kitchen_id: string
          meal_slot: string | null
          out_for_delivery_at: string | null
          payment_method: string
          payment_status: string
          platform_fee: number
          prep_time_mins: number
          preparing_at: string | null
          rating: number | null
          razorpay_order_id: string | null
          razorpay_payment_id: string | null
          rider_id: string | null
          rider_lat: number | null
          rider_lng: number | null
          rider_location_at: string | null
          scheduled_date: string | null
          scheduled_time: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          buddy_order_id?: string | null
          cod_handling_fee?: number
          cooking_instructions?: string
          coupon_code?: string | null
          created_at?: string
          customer_name?: string
          customer_phone?: string
          delivered_at?: string | null
          delivery_address: string
          delivery_fee: number
          delivery_instructions?: string
          discount?: number
          friday_reward?: string | null
          gate_drop?: boolean
          grand_total: number
          id?: string
          item_total: number
          items: NonNullable<Json>
          kitchen_id: string
          meal_slot?: string | null
          out_for_delivery_at?: string | null
          payment_method: string
          payment_status?: string
          platform_fee: number
          prep_time_mins?: number
          preparing_at?: string | null
          rating?: number | null
          razorpay_order_id?: string | null
          razorpay_payment_id?: string | null
          rider_id?: string | null
          rider_lat?: number | null
          rider_lng?: number | null
          rider_location_at?: string | null
          scheduled_date?: string | null
          scheduled_time?: string | null
          status?: string
          user_id: string
        }
        Update: {
          buddy_order_id?: string | null
          cod_handling_fee?: number
          cooking_instructions?: string
          coupon_code?: string | null
          created_at?: string
          customer_name?: string
          customer_phone?: string
          delivered_at?: string | null
          delivery_address?: string
          delivery_fee?: number
          delivery_instructions?: string
          discount?: number
          friday_reward?: string | null
          gate_drop?: boolean
          grand_total?: number
          id?: string
          item_total?: number
          items?: NonNullable<Json>
          kitchen_id?: string
          meal_slot?: string | null
          out_for_delivery_at?: string | null
          payment_method?: string
          payment_status?: string
          platform_fee?: number
          prep_time_mins?: number
          preparing_at?: string | null
          rating?: number | null
          razorpay_order_id?: string | null
          razorpay_payment_id?: string | null
          rider_id?: string | null
          rider_lat?: number | null
          rider_lng?: number | null
          rider_location_at?: string | null
          scheduled_date?: string | null
          scheduled_time?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_buddy_order_id_fkey"
            columns: ["buddy_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_kitchen_id_fkey"
            columns: ["kitchen_id"]
            isOneToOne: false
            referencedRelation: "kitchens"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_checkouts: {
        Row: {
          amount: number
          created_at: string
          id: string
          order_id: string | null
          razorpay_order_id: string | null
          snapshot: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          order_id?: string | null
          razorpay_order_id?: string | null
          snapshot: NonNullable<Json>
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          order_id?: string | null
          razorpay_order_id?: string | null
          snapshot?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_checkouts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string
          id: string
          phone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name?: string
          id: string
          phone?: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          phone?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      acquire_geocoding_lookup: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      admin_business_orders: {
        Args: { _after?: string; _customer?: string; _limit?: number }
        Returns: Json
      }
      admin_business_summary: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_customer_page: {
        Args: { _after?: string; _limit?: number }
        Returns: Json
      }
      admin_weekly_metrics: { Args: { _week: string }; Returns: Json }
      buddy_address_key: { Args: { _address: string }; Returns: string }
      business_order_collected: {
        Args: {
          _method: string
          _payment_status: string
          _provider_order: string
          _provider_payment: string
          _status: string
        }
        Returns: boolean
      }
      cache_geocoding_result: {
        Args: { _key: string; _response: Json }
        Returns: undefined
      }
      claim_admin_weekly_summary: { Args: { _week: string }; Returns: string }
      claim_rider_order: { Args: { _order_id: string }; Returns: undefined }
      complete_online_checkout: {
        Args: {
          _amount: number
          _checkout_id: string
          _payment_id: string
          _razorpay_order_id: string
        }
        Returns: string
      }
      coupon_uses_left: { Args: Record<PropertyKey, never>; Returns: number }
      finish_geocoding_lookup: { Args: { _lease: string }; Returns: undefined }
      gate_buddy_matches: {
        Args: { _host: Json; _now: string; _request: Json }
        Returns: boolean
      }
      gate_buddy_preview: {
        Args: {
          _date: string
          _doorstep: string
          _host: string
          _kitchen: string
          _time: string
        }
        Returns: boolean
      }
      grant_delivery_role: { Args: { _email: string }; Returns: undefined }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_business_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      my_friday_reward: { Args: { _date: string }; Returns: boolean }
      my_tiffin_streak: { Args: Record<PropertyKey, never>; Returns: number }
      place_order: {
        Args: {
          _cooking: string
          _coupon: string
          _delivery_instr: string
          _doorstep_id: string
          _items: Json
          _kitchen_id: string
          _payment_method: string
        }
        Returns: string
      }
      place_order_v2: {
        Args: {
          _cooking: string
          _coupon: string
          _delivery_instr: string
          _doorstep_id: string
          _gate_drop?: boolean
          _items: Json
          _kitchen_id: string
          _meal_slot?: string
          _payment_method: string
          _scheduled_date?: string
        }
        Returns: string
      }
      place_order_v3: {
        Args: {
          _cooking: string
          _coupon: string
          _delivery_instr: string
          _doorstep_id: string
          _gate_drop?: boolean
          _items: Json
          _kitchen_id: string
          _payment_method: string
          _scheduled_date?: string
          _scheduled_time?: string
        }
        Returns: string
      }
      place_order_v4: {
        Args: {
          _buddy_order?: string
          _cooking: string
          _coupon: string
          _delivery_instr: string
          _doorstep_id: string
          _gate_drop?: boolean
          _items: Json
          _kitchen_id: string
          _payment_method: string
          _scheduled_date?: string
          _scheduled_time?: string
        }
        Returns: string
      }
      prepare_online_checkout: {
        Args: {
          _cooking: string
          _coupon: string
          _delivery_instr: string
          _doorstep_id: string
          _gate_drop?: boolean
          _items: Json
          _kitchen_id: string
          _scheduled_date?: string
          _scheduled_time?: string
        }
        Returns: string
      }
      prepare_online_checkout_v2: {
        Args: {
          _buddy_order?: string
          _cooking: string
          _coupon: string
          _delivery_instr: string
          _doorstep_id: string
          _gate_drop?: boolean
          _items: Json
          _kitchen_id: string
          _scheduled_date?: string
          _scheduled_time?: string
        }
        Returns: string
      }
      rate_order: {
        Args: { _order_id: string; _rating: number }
        Returns: undefined
      }
      tiffin_streak_for_days: {
        Args: { _day: string; _days: string[] }
        Returns: number
      }
      tiffin_week_streak: {
        Args: { _day: string; _user: string }
        Returns: number
      }
      update_order_status: {
        Args: { _order_id: string; _status: string }
        Returns: undefined
      }
      update_order_status_v2: {
        Args: { _order_id: string; _prep_time_mins?: number; _status: string }
        Returns: undefined
      }
      update_rider_location: {
        Args: { _order_id: string; _rider_lat: number; _rider_lng: number }
        Returns: undefined
      }
      verify_gate_buddy: {
        Args: {
          _address: string
          _date: string
          _host: string
          _kitchen: string
          _time: string
          _user: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "delivery"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "delivery"],
    },
  },
} as const
