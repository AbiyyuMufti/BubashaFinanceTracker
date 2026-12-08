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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      accounts: {
        Row: {
          archived: boolean
          household_id: string
          id: string
          is_gold: boolean
          is_savings: boolean
          name: string
          owner_id: string
          starting_balance: number
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          household_id?: string
          id?: string
          is_gold?: boolean
          is_savings?: boolean
          name: string
          owner_id: string
          starting_balance?: number
        }
        Update: {
          archived?: boolean
          household_id?: string
          id?: string
          is_gold?: boolean
          is_savings?: boolean
          name?: string
          owner_id?: string
          starting_balance?: number
        }
        Relationships: [
          {
            foreignKeyName: "accounts_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accounts_household_id_owner_id_fkey"
            columns: ["household_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["household_id", "id"]
          },
        ]
      }
      balance_checks: {
        Row: {
          account_id: string
          actual_balance: number
          created_at: string
          date: string
          household_id: string
          id: string
          member_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          actual_balance: number
          created_at?: string
          date: string
          household_id?: string
          id?: string
          member_id?: string
        }
        Update: {
          account_id?: string
          actual_balance?: number
          created_at?: string
          date?: string
          household_id?: string
          id?: string
          member_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "balance_checks_household_id_account_id_fkey"
            columns: ["household_id", "account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["household_id", "id"]
          },
          {
            foreignKeyName: "balance_checks_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "balance_checks_household_id_member_id_fkey"
            columns: ["household_id", "member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["household_id", "id"]
          },
        ]
      }
      entries: {
        Row: {
          account_id: string | null
          add_to_daily: boolean
          amount: number
          before_check: boolean
          budget_month: string
          created_at: string
          date: string
          fund_id: string | null
          household_id: string
          id: string
          item_id: string | null
          kind: string
          member_id: string
          note: string
          personal: boolean
          to_account_id: string | null
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          add_to_daily?: boolean
          amount: number
          before_check?: boolean
          budget_month: string
          created_at?: string
          date: string
          fund_id?: string | null
          household_id?: string
          id?: string
          item_id?: string | null
          kind: string
          member_id?: string
          note?: string
          personal?: boolean
          to_account_id?: string | null
        }
        Update: {
          account_id?: string | null
          add_to_daily?: boolean
          amount?: number
          before_check?: boolean
          budget_month?: string
          created_at?: string
          date?: string
          fund_id?: string | null
          household_id?: string
          id?: string
          item_id?: string | null
          kind?: string
          member_id?: string
          note?: string
          personal?: boolean
          to_account_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "entries_household_id_account_id_fkey"
            columns: ["household_id", "account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["household_id", "id"]
          },
          {
            foreignKeyName: "entries_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entries_household_id_fund_id_fkey"
            columns: ["household_id", "fund_id"]
            isOneToOne: false
            referencedRelation: "funds"
            referencedColumns: ["household_id", "id"]
          },
          {
            foreignKeyName: "entries_household_id_item_id_fkey"
            columns: ["household_id", "item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["household_id", "id"]
          },
          {
            foreignKeyName: "entries_household_id_member_id_fkey"
            columns: ["household_id", "member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["household_id", "id"]
          },
          {
            foreignKeyName: "entries_household_id_to_account_id_fkey"
            columns: ["household_id", "to_account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["household_id", "id"]
          },
        ]
      }
      fund_allocations: {
        Row: {
          amount: number
          created_at: string
          date: string
          fund_id: string
          grams: number
          household_id: string
          id: string
          lot_id: string | null
          member_id: string
          note: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          date: string
          fund_id: string
          grams?: number
          household_id?: string
          id?: string
          lot_id?: string | null
          member_id?: string
          note?: string
        }
        Update: {
          amount?: number
          created_at?: string
          date?: string
          fund_id?: string
          grams?: number
          household_id?: string
          id?: string
          lot_id?: string | null
          member_id?: string
          note?: string
        }
        Relationships: [
          {
            foreignKeyName: "fund_allocations_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fund_allocations_household_id_fund_id_fkey"
            columns: ["household_id", "fund_id"]
            isOneToOne: false
            referencedRelation: "funds"
            referencedColumns: ["household_id", "id"]
          },
          {
            foreignKeyName: "fund_allocations_household_id_member_id_fkey"
            columns: ["household_id", "member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["household_id", "id"]
          },
          {
            foreignKeyName: "fund_allocations_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "gold_lots"
            referencedColumns: ["id"]
          },
        ]
      }
      funds: {
        Row: {
          archived: boolean
          created_at: string
          due_date: string | null
          household_id: string
          id: string
          monthly: number | null
          name: string
          starting: number
          target: number
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          created_at?: string
          due_date?: string | null
          household_id?: string
          id?: string
          monthly?: number | null
          name: string
          starting?: number
          target?: number
        }
        Update: {
          archived?: boolean
          created_at?: string
          due_date?: string | null
          household_id?: string
          id?: string
          monthly?: number | null
          name?: string
          starting?: number
          target?: number
        }
        Relationships: [
          {
            foreignKeyName: "funds_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      gold_lots: {
        Row: {
          account_id: string
          bought_on: string
          buy_entry_id: string | null
          cost: number
          fund_id: string | null
          grams: number
          household_id: string
          id: string
          sell_entry_id: string | null
          sold_for: number | null
          sold_on: string | null
        }
        ComputedFields: never
        Insert: {
          account_id: string
          bought_on: string
          buy_entry_id?: string | null
          cost: number
          fund_id?: string | null
          grams: number
          household_id?: string
          id?: string
          sell_entry_id?: string | null
          sold_for?: number | null
          sold_on?: string | null
        }
        Update: {
          account_id?: string
          bought_on?: string
          buy_entry_id?: string | null
          cost?: number
          fund_id?: string | null
          grams?: number
          household_id?: string
          id?: string
          sell_entry_id?: string | null
          sold_for?: number | null
          sold_on?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gold_lots_buy_entry_id_fkey"
            columns: ["buy_entry_id"]
            isOneToOne: false
            referencedRelation: "entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gold_lots_household_id_account_id_fkey"
            columns: ["household_id", "account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["household_id", "id"]
          },
          {
            foreignKeyName: "gold_lots_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gold_lots_household_id_fund_id_fkey"
            columns: ["household_id", "fund_id"]
            isOneToOne: false
            referencedRelation: "funds"
            referencedColumns: ["household_id", "id"]
          },
          {
            foreignKeyName: "gold_lots_sell_entry_id_fkey"
            columns: ["sell_entry_id"]
            isOneToOne: false
            referencedRelation: "entries"
            referencedColumns: ["id"]
          },
        ]
      }
      households: {
        Row: {
          first_month: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          first_month: string
          id?: string
          name: string
        }
        Update: {
          first_month?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      items: {
        Row: {
          archived: boolean
          group_name: string
          household_id: string
          id: string
          is_fallback: boolean
          name: string
          sort_order: number
          type: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          group_name: string
          household_id?: string
          id?: string
          is_fallback?: boolean
          name: string
          sort_order?: number
          type: string
        }
        Update: {
          archived?: boolean
          group_name?: string
          household_id?: string
          id?: string
          is_fallback?: boolean
          name?: string
          sort_order?: number
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "items_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          display_name: string
          household_id: string
          id: string
          role: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          display_name: string
          household_id: string
          id?: string
          role: string
          user_id?: string | null
        }
        Update: {
          display_name?: string
          household_id?: string
          id?: string
          role?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "members_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_lines: {
        Row: {
          completed_at: string | null
          household_id: string
          item_id: string
          month: string
          planned: number
          released: boolean
          reserve_account_id: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          household_id?: string
          item_id: string
          month: string
          planned?: number
          released?: boolean
          reserve_account_id?: string | null
        }
        Update: {
          completed_at?: string | null
          household_id?: string
          item_id?: string
          month?: string
          planned?: number
          released?: boolean
          reserve_account_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "plan_lines_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plan_lines_household_id_item_id_fkey"
            columns: ["household_id", "item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["household_id", "id"]
          },
          {
            foreignKeyName: "plan_lines_household_id_reserve_account_id_fkey"
            columns: ["household_id", "reserve_account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["household_id", "id"]
          },
        ]
      }
      scenarios: {
        Row: {
          daily: number | null
          household_id: string
          id: string
          name: string
          rows: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          daily?: number | null
          household_id?: string
          id?: string
          name: string
          rows: NonNullable<Json>
        }
        Update: {
          daily?: number | null
          household_id?: string
          id?: string
          name?: string
          rows?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "scenarios_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      buy_gold: {
        Args: {
          p_account: string
          p_cost: number
          p_date: string
          p_fund: string
          p_gold?: string
          p_grams: number
          p_set_aside: boolean
        }
        Returns: string
      }
      keep_alive: { Args: Record<PropertyKey, never>; Returns: boolean }
      my_household: { Args: Record<PropertyKey, never>; Returns: string }
      my_member: { Args: Record<PropertyKey, never>; Returns: string }
      sell_gold: {
        Args: {
          p_account: string
          p_amount: number
          p_date: string
          p_fund?: string
          p_grams?: number
          p_lot: string
        }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
