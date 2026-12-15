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
      addresses: {
        Row: {
          area: string
          created_at: string
          details: string
          id: string
          is_default: boolean
          label: string
          phone: string
          recipient: string
          user_id: string
          zone_id: string | null
        }
        ComputedFields: never
        Insert: {
          area?: string
          created_at?: string
          details?: string
          id?: string
          is_default?: boolean
          label?: string
          phone: string
          recipient: string
          user_id: string
          zone_id?: string | null
        }
        Update: {
          area?: string
          created_at?: string
          details?: string
          id?: string
          is_default?: boolean
          label?: string
          phone?: string
          recipient?: string
          user_id?: string
          zone_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "addresses_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "delivery_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity: string
          entity_id: string
          id: string
          summary: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity: string
          entity_id?: string
          id?: string
          summary?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity?: string
          entity_id?: string
          id?: string
          summary?: string
        }
        Relationships: []
      }
      cart_items: {
        Row: {
          created_at: string
          product_id: string
          quantity: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          product_id: string
          quantity?: number
          user_id: string
        }
        Update: {
          created_at?: string
          product_id?: string
          quantity?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cart_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      cart_lines: {
        Row: {
          created_at: string
          id: string
          product_id: string
          quantity: number
          updated_at: string
          user_id: string
          variation_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          product_id: string
          quantity?: number
          updated_at?: string
          user_id: string
          variation_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string
          quantity?: number
          updated_at?: string
          user_id?: string
          variation_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cart_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_lines_variation_id_fkey"
            columns: ["variation_id"]
            isOneToOne: false
            referencedRelation: "product_variations"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          icon: string
          id: string
          name: string
          parent_id: string | null
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon?: string
          id?: string
          name: string
          parent_id?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          icon?: string
          id?: string
          name?: string
          parent_id?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_messages: {
        Row: {
          created_at: string
          email: string
          handled: boolean
          id: string
          message: string
          name: string
          phone: string
          topic: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          handled?: boolean
          id?: string
          message: string
          name: string
          phone?: string
          topic?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          handled?: boolean
          id?: string
          message?: string
          name?: string
          phone?: string
          topic?: string
          user_id?: string | null
        }
        Relationships: []
      }
      delivery_zones: {
        Row: {
          active: boolean
          created_at: string
          eta_text: string
          fee: number
          free_over: number | null
          id: string
          name: string
          region: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          eta_text?: string
          fee?: number
          free_over?: number | null
          id?: string
          name: string
          region?: string
          sort_order?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          eta_text?: string
          fee?: number
          free_over?: number | null
          id?: string
          name?: string
          region?: string
          sort_order?: number
        }
        Relationships: []
      }
      discount_codes: {
        Row: {
          active: boolean
          code: string
          created_at: string
          expires_at: string | null
          id: string
          kind: string
          max_uses: number | null
          min_order: number
          uses: number
          value: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          expires_at?: string | null
          id?: string
          kind?: string
          max_uses?: number | null
          min_order?: number
          uses?: number
          value: number
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          kind?: string
          max_uses?: number | null
          min_order?: number
          uses?: number
          value?: number
        }
        Relationships: []
      }
      order_events: {
        Row: {
          created_at: string
          id: string
          note: string
          order_id: string
          status: Database["public"]["Enums"]["order_status"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          note?: string
          order_id: string
          status: Database["public"]["Enums"]["order_status"]
        }
        Update: {
          created_at?: string
          id?: string
          note?: string
          order_id?: string
          status?: Database["public"]["Enums"]["order_status"]
        }
        Relationships: [
          {
            foreignKeyName: "order_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          image_url: string | null
          name: string
          order_id: string
          product_id: string | null
          quantity: number
          seller_id: string | null
          unit_price: number
          variation_id: string | null
          variation_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_url?: string | null
          name: string
          order_id: string
          product_id?: string | null
          quantity: number
          seller_id?: string | null
          unit_price: number
          variation_id?: string | null
          variation_name?: string
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string | null
          name?: string
          order_id?: string
          product_id?: string | null
          quantity?: number
          seller_id?: string | null
          unit_price?: number
          variation_id?: string | null
          variation_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_variation_id_fkey"
            columns: ["variation_id"]
            isOneToOne: false
            referencedRelation: "product_variations"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          address_details: string
          area: string
          checkout_key: string | null
          created_at: string
          customer_message: string
          customer_notes: string
          delivered_at: string | null
          delivery_fee: number
          delivery_notes: string
          delivery_person: string
          discount: number
          discount_code: string | null
          id: string
          internal_notes: string
          order_number: string
          payment_method: string
          payment_status: Database["public"]["Enums"]["payment_status"]
          phone: string
          recipient: string
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
          user_id: string
          zone_id: string | null
          zone_name: string
        }
        ComputedFields: never
        Insert: {
          address_details?: string
          area?: string
          checkout_key?: string | null
          created_at?: string
          customer_message?: string
          customer_notes?: string
          delivered_at?: string | null
          delivery_fee?: number
          delivery_notes?: string
          delivery_person?: string
          discount?: number
          discount_code?: string | null
          id?: string
          internal_notes?: string
          order_number?: string
          payment_method?: string
          payment_status?: Database["public"]["Enums"]["payment_status"]
          phone: string
          recipient: string
          status?: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at?: string
          user_id: string
          zone_id?: string | null
          zone_name?: string
        }
        Update: {
          address_details?: string
          area?: string
          checkout_key?: string | null
          created_at?: string
          customer_message?: string
          customer_notes?: string
          delivered_at?: string | null
          delivery_fee?: number
          delivery_notes?: string
          delivery_person?: string
          discount?: number
          discount_code?: string | null
          id?: string
          internal_notes?: string
          order_number?: string
          payment_method?: string
          payment_status?: Database["public"]["Enums"]["payment_status"]
          phone?: string
          recipient?: string
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number
          total?: number
          updated_at?: string
          user_id?: string
          zone_id?: string | null
          zone_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "delivery_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          method: string
          order_id: string
          provider: string
          provider_tx_id: string | null
          status: Database["public"]["Enums"]["payment_status"]
          tx_ref: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          id?: string
          method?: string
          order_id: string
          provider?: string
          provider_tx_id?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          tx_ref: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          method?: string
          order_id?: string
          provider?: string
          provider_tx_id?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          tx_ref?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      product_images: {
        Row: {
          alt_text: string
          created_at: string
          id: string
          path: string
          product_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          alt_text?: string
          created_at?: string
          id?: string
          path: string
          product_id: string
          sort_order?: number
        }
        Update: {
          alt_text?: string
          created_at?: string
          id?: string
          path?: string
          product_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_sourcing: {
        Row: {
          notes: string
          product_id: string
          supplier_cost: number | null
          supplier_name: string
          supplier_ref: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          notes?: string
          product_id: string
          supplier_cost?: number | null
          supplier_name?: string
          supplier_ref?: string
          updated_at?: string
        }
        Update: {
          notes?: string
          product_id?: string
          supplier_cost?: number | null
          supplier_name?: string
          supplier_ref?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_sourcing_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_variations: {
        Row: {
          available: boolean
          created_at: string
          id: string
          name: string
          price_adjustment: number
          product_id: string
          sort_order: number
          stock_qty: number | null
        }
        ComputedFields: never
        Insert: {
          available?: boolean
          created_at?: string
          id?: string
          name: string
          price_adjustment?: number
          product_id: string
          sort_order?: number
          stock_qty?: number | null
        }
        Update: {
          available?: boolean
          created_at?: string
          id?: string
          name?: string
          price_adjustment?: number
          product_id?: string
          sort_order?: number
          stock_qty?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "product_variations_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          availability: Database["public"]["Enums"]["product_availability"]
          brand: string
          category_id: string | null
          compare_at_price: number | null
          created_at: string
          description: string
          featured: boolean
          id: string
          image_url: string | null
          name: string
          price: number
          seller_id: string | null
          slug: string
          sourcing_days: number
          status: Database["public"]["Enums"]["listing_status"]
          stock_qty: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          availability?: Database["public"]["Enums"]["product_availability"]
          brand?: string
          category_id?: string | null
          compare_at_price?: number | null
          created_at?: string
          description?: string
          featured?: boolean
          id?: string
          image_url?: string | null
          name: string
          price: number
          seller_id?: string | null
          slug: string
          sourcing_days?: number
          status?: Database["public"]["Enums"]["listing_status"]
          stock_qty?: number | null
          updated_at?: string
        }
        Update: {
          availability?: Database["public"]["Enums"]["product_availability"]
          brand?: string
          category_id?: string | null
          compare_at_price?: number | null
          created_at?: string
          description?: string
          featured?: boolean
          id?: string
          image_url?: string | null
          name?: string
          price?: number
          seller_id?: string | null
          slug?: string
          sourcing_days?: number
          status?: Database["public"]["Enums"]["listing_status"]
          stock_qty?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string
          id: string
          phone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string
          full_name?: string
          id: string
          phone?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          phone?: string
          updated_at?: string
        }
        Relationships: []
      }
      promotional_banners: {
        Row: {
          active: boolean
          body: string
          created_at: string
          cta_label: string
          cta_path: string
          ends_at: string | null
          id: string
          sort_order: number
          starts_at: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          body?: string
          created_at?: string
          cta_label?: string
          cta_path?: string
          ends_at?: string | null
          id?: string
          sort_order?: number
          starts_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          body?: string
          created_at?: string
          cta_label?: string
          cta_path?: string
          ends_at?: string | null
          id?: string
          sort_order?: number
          starts_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      seller_applications: {
        Row: {
          business_name: string
          categories: string
          contact_name: string
          created_at: string
          description: string
          email: string
          id: string
          location: string
          phone: string
          review_note: string
          status: Database["public"]["Enums"]["application_status"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          business_name: string
          categories?: string
          contact_name: string
          created_at?: string
          description?: string
          email?: string
          id?: string
          location?: string
          phone: string
          review_note?: string
          status?: Database["public"]["Enums"]["application_status"]
          user_id: string
        }
        Update: {
          business_name?: string
          categories?: string
          contact_name?: string
          created_at?: string
          description?: string
          email?: string
          id?: string
          location?: string
          phone?: string
          review_note?: string
          status?: Database["public"]["Enums"]["application_status"]
          user_id?: string
        }
        Relationships: []
      }
      storefront_settings: {
        Row: {
          airtel_money_enabled: boolean
          cancellation_enabled: boolean
          card_enabled: boolean
          cash_on_delivery_enabled: boolean
          id: boolean
          mobile_money_enabled: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          airtel_money_enabled?: boolean
          cancellation_enabled?: boolean
          card_enabled?: boolean
          cash_on_delivery_enabled?: boolean
          id?: boolean
          mobile_money_enabled?: boolean
          updated_at?: string
        }
        Update: {
          airtel_money_enabled?: boolean
          cancellation_enabled?: boolean
          card_enabled?: boolean
          cash_on_delivery_enabled?: boolean
          id?: boolean
          mobile_money_enabled?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      wishlist_items: {
        Row: {
          created_at: string
          product_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          product_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          product_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wishlist_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_exists: { Args: Record<PropertyKey, never>; Returns: boolean }
      cancel_own_order: { Args: { _order_id: string }; Returns: string }
      claim_first_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      discount_amount: {
        Args: { _code: string; _subtotal: number }
        Returns: number
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_manager: { Args: { _user_id: string }; Returns: boolean }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      place_order:
        | {
            Args: {
              _area: string
              _code: string
              _details: string
              _notes: string
              _payment_method: string
              _phone: string
              _recipient: string
              _zone_id: string
            }
            Returns: string
          }
        | {
            Args: {
              _area: string
              _checkout_key: string
              _code: string
              _details: string
              _notes: string
              _payment_method: string
              _phone: string
              _recipient: string
              _zone_id: string
            }
            Returns: string
          }
      popular_product_ids: {
        Args: Record<PropertyKey, never>
        Returns: {
          product_id: string
          units: number
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "manager" | "staff" | "seller"
      application_status: "pending" | "approved" | "rejected"
      listing_status: "draft" | "pending" | "published" | "rejected"
      order_status:
        | "pending_review"
        | "confirmed"
        | "paid"
        | "sourcing"
        | "out_for_delivery"
        | "delivered"
        | "completed"
        | "cancelled"
        | "processing"
        | "ready_for_dispatch"
      payment_status: "unpaid" | "pending" | "paid" | "failed" | "refunded"
      product_availability: "available" | "on_request" | "out_of_stock"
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
      app_role: ["admin", "manager", "staff", "seller"],
      application_status: ["pending", "approved", "rejected"],
      listing_status: ["draft", "pending", "published", "rejected"],
      order_status: [
        "pending_review",
        "confirmed",
        "paid",
        "sourcing",
        "out_for_delivery",
        "delivered",
        "completed",
        "cancelled",
        "processing",
        "ready_for_dispatch",
      ],
      payment_status: ["unpaid", "pending", "paid", "failed", "refunded"],
      product_availability: ["available", "on_request", "out_of_stock"],
    },
  },
} as const
