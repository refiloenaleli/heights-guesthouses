export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      bookings: {
        Row: {
          check_in: string;
          check_out: string;
          created_at: string;
          guest_email: string;
          guest_house: string;
          guest_name: string;
          guest_phone: string;
          guests_count: number;
          id: string;
          quoted_price: string | null;
          rooms_count: number;
          room_type: string;
          special_requests: string | null;
          status: string;
          updated_at: string;
        };
        Insert: {
          check_in: string;
          check_out: string;
          created_at?: string;
          guest_email: string;
          guest_house: string;
          guest_name: string;
          guest_phone: string;
          guests_count?: number;
          id?: string;
          quoted_price?: string | null;
          rooms_count?: number;
          room_type: string;
          special_requests?: string | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          check_in?: string;
          check_out?: string;
          created_at?: string;
          guest_email?: string;
          guest_house?: string;
          guest_name?: string;
          guest_phone?: string;
          guests_count?: number;
          id?: string;
          quoted_price?: string | null;
          rooms_count?: number;
          room_type?: string;
          special_requests?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      contact_inquiries: {
        Row: {
          id: string;
          guest_house: string;
          sender_name: string;
          sender_email: string;
          subject: string;
          message: string;
          is_read: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          guest_house: string;
          sender_name: string;
          sender_email: string;
          subject: string;
          message: string;
          is_read?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          guest_house?: string;
          sender_name?: string;
          sender_email?: string;
          subject?: string;
          message?: string;
          is_read?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      contact_settings: {
        Row: {
          address: string;
          email: string;
          guest_house: string;
          id: string;
          phone: string;
          updated_at: string;
          whatsapp: string;
        };
        Insert: {
          address: string;
          email: string;
          guest_house: string;
          id?: string;
          phone: string;
          updated_at?: string;
          whatsapp: string;
        };
        Update: {
          address?: string;
          email?: string;
          guest_house?: string;
          id?: string;
          phone?: string;
          updated_at?: string;
          whatsapp?: string;
        };
        Relationships: [];
      };
      gallery_images: {
        Row: {
          alt_text: string;
          category: string;
          created_at: string;
          display_order: number;
          guest_house: string;
          id: string;
          image_url: string;
        };
        Insert: {
          alt_text: string;
          category?: string;
          created_at?: string;
          display_order?: number;
          guest_house: string;
          id?: string;
          image_url: string;
        };
        Update: {
          alt_text?: string;
          category?: string;
          created_at?: string;
          display_order?: number;
          guest_house?: string;
          id?: string;
          image_url?: string;
        };
        Relationships: [];
      };
      menu_items: {
        Row: {
          category: string;
          created_at: string;
          description: string;
          display_order: number;
          guest_house: string;
          id: string;
          image_url: string | null;
          is_available: boolean;
          name: string;
          price: string;
          updated_at: string;
        };
        Insert: {
          category?: string;
          created_at?: string;
          description?: string;
          display_order?: number;
          guest_house: string;
          id?: string;
          image_url?: string | null;
          is_available?: boolean;
          name: string;
          price: string;
          updated_at?: string;
        };
        Update: {
          category?: string;
          created_at?: string;
          description?: string;
          display_order?: number;
          guest_house?: string;
          id?: string;
          image_url?: string | null;
          is_available?: boolean;
          name?: string;
          price?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      promotions: {
        Row: {
          created_at: string;
          description: string;
          discount_percentage: number | null;
          guest_house: string;
          id: string;
          image_url: string | null;
          is_active: boolean;
          title: string;
          updated_at: string;
          valid_from: string | null;
          valid_until: string | null;
        };
        Insert: {
          created_at?: string;
          description?: string;
          discount_percentage?: number | null;
          guest_house: string;
          id?: string;
          image_url?: string | null;
          is_active?: boolean;
          title: string;
          updated_at?: string;
          valid_from?: string | null;
          valid_until?: string | null;
        };
        Update: {
          created_at?: string;
          description?: string;
          discount_percentage?: number | null;
          guest_house?: string;
          id?: string;
          image_url?: string | null;
          is_active?: boolean;
          title?: string;
          updated_at?: string;
          valid_from?: string | null;
          valid_until?: string | null;
        };
        Relationships: [];
      };
      reviews: {
        Row: {
          comment: string;
          created_at: string;
          guest_house: string;
          id: string;
          is_approved: boolean;
          rating: number;
          reviewer_name: string;
        };
        Insert: {
          comment: string;
          created_at?: string;
          guest_house: string;
          id?: string;
          is_approved?: boolean;
          rating: number;
          reviewer_name: string;
        };
        Update: {
          comment?: string;
          created_at?: string;
          guest_house?: string;
          id?: string;
          is_approved?: boolean;
          rating?: number;
          reviewer_name?: string;
        };
        Relationships: [];
      };
      site_images: {
        Row: {
          alt_text: string;
          created_at: string;
          display_order: number;
          id: string;
          image_url: string;
          slot_key: string;
          updated_at: string;
        };
        Insert: {
          alt_text?: string;
          created_at?: string;
          display_order?: number;
          id?: string;
          image_url: string;
          slot_key: string;
          updated_at?: string;
        };
        Update: {
          alt_text?: string;
          created_at?: string;
          display_order?: number;
          id?: string;
          image_url?: string;
          slot_key?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      room_prices: {
        Row: {
          created_at: string;
          description: string;
          long_description: string;
          bed_info: string;
          display_order: number;
          features: string[];
          guest_house: string;
          id: string;
          price: string;
          price_note: string | null;
          room_count: number;
          room_type: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          description?: string;
          long_description?: string;
          bed_info?: string;
          display_order?: number;
          features?: string[];
          guest_house: string;
          id?: string;
          price: string;
          price_note?: string | null;
          room_count?: number;
          room_type: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          description?: string;
          long_description?: string;
          bed_info?: string;
          display_order?: number;
          features?: string[];
          guest_house?: string;
          id?: string;
          price?: string;
          price_note?: string | null;
          room_count?: number;
          room_type?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      room_images: {
        Row: {
          id: string;
          guest_house: string;
          room_type: string;
          image_url: string;
          alt_text: string;
          display_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          guest_house: string;
          room_type: string;
          image_url: string;
          alt_text?: string;
          display_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          guest_house?: string;
          room_type?: string;
          image_url?: string;
          alt_text?: string;
          display_order?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      dining_banners: {
        Row: {
          id: string;
          guest_house: string;
          image_url: string;
          title: string;
          description: string;
          banner_type: string;
          display_order: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          guest_house: string;
          image_url?: string;
          title?: string;
          description?: string;
          banner_type?: string;
          display_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          guest_house?: string;
          image_url?: string;
          title?: string;
          description?: string;
          banner_type?: string;
          display_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      menu_images: {
        Row: {
          id: string;
          guest_house: string;
          image_url: string;
          title: string;
          caption: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          guest_house: string;
          image_url: string;
          title?: string;
          caption?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          guest_house?: string;
          image_url?: string;
          title?: string;
          caption?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
    };
    Enums: {
      app_role: "admin" | "user";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const;
