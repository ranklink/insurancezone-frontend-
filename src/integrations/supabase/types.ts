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
      call_logs: {
        Row: {
          agent_id: string | null
          called_at: string
          customer_id: string
          id: string
          next_followup_date: string | null
          notes: string | null
          outcome: Database["public"]["Enums"]["call_outcome"]
          policy_id: string
          response: Database["public"]["Enums"]["call_response"] | null
        }
        Insert: {
          agent_id?: string | null
          called_at?: string
          customer_id: string
          id?: string
          next_followup_date?: string | null
          notes?: string | null
          outcome: Database["public"]["Enums"]["call_outcome"]
          policy_id: string
          response?: Database["public"]["Enums"]["call_response"] | null
        }
        Update: {
          agent_id?: string | null
          called_at?: string
          customer_id?: string
          id?: string
          next_followup_date?: string | null
          notes?: string | null
          outcome?: Database["public"]["Enums"]["call_outcome"]
          policy_id?: string
          response?: Database["public"]["Enums"]["call_response"] | null
        }
        Relationships: [
          {
            foreignKeyName: "call_logs_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "call_logs_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "call_logs_policy_id_fkey"
            columns: ["policy_id"]
            isOneToOne: false
            referencedRelation: "policies"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string | null
          alt_phone: string | null
          assigned_agent_id: string | null
          created_at: string
          date_of_birth: string | null
          email: string | null
          full_name: string
          id: string
          notes: string | null
          phone: string
        }
        Insert: {
          address?: string | null
          alt_phone?: string | null
          assigned_agent_id?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          full_name: string
          id?: string
          notes?: string | null
          phone: string
        }
        Update: {
          address?: string | null
          alt_phone?: string | null
          assigned_agent_id?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          full_name?: string
          id?: string
          notes?: string | null
          phone?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_assigned_agent_id_fkey"
            columns: ["assigned_agent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      policies: {
        Row: {
          created_at: string
          customer_id: string
          document_url: string | null
          id: string
          insurer_name: string
          payment_frequency: Database["public"]["Enums"]["payment_frequency"]
          plan_name: string | null
          policy_number: string
          policy_type: Database["public"]["Enums"]["policy_type"]
          premium_amount: number
          renewal_date: string
          start_date: string
          status: Database["public"]["Enums"]["policy_status"]
          sum_assured: number | null
          vehicle_or_insured_details: string | null
        }
        Insert: {
          created_at?: string
          customer_id: string
          document_url?: string | null
          id?: string
          insurer_name: string
          payment_frequency?: Database["public"]["Enums"]["payment_frequency"]
          plan_name?: string | null
          policy_number: string
          policy_type?: Database["public"]["Enums"]["policy_type"]
          premium_amount?: number
          renewal_date: string
          start_date: string
          status?: Database["public"]["Enums"]["policy_status"]
          sum_assured?: number | null
          vehicle_or_insured_details?: string | null
        }
        Update: {
          created_at?: string
          customer_id?: string
          document_url?: string | null
          id?: string
          insurer_name?: string
          payment_frequency?: Database["public"]["Enums"]["payment_frequency"]
          plan_name?: string | null
          policy_number?: string
          policy_type?: Database["public"]["Enums"]["policy_type"]
          premium_amount?: number
          renewal_date?: string
          start_date?: string
          status?: Database["public"]["Enums"]["policy_status"]
          sum_assured?: number | null
          vehicle_or_insured_details?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "policies_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      policy_terms: {
        Row: {
          id: string
          policy_id: string
          premium_amount: number
          renewal_date: string
          renewed_at: string
          renewed_by: string | null
          start_date: string
        }
        Insert: {
          id?: string
          policy_id: string
          premium_amount: number
          renewal_date: string
          renewed_at?: string
          renewed_by?: string | null
          start_date: string
        }
        Update: {
          id?: string
          policy_id?: string
          premium_amount?: number
          renewal_date?: string
          renewed_at?: string
          renewed_by?: string | null
          start_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "policy_terms_policy_id_fkey"
            columns: ["policy_id"]
            isOneToOne: false
            referencedRelation: "policies"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          id: string
          name: string
          phone: string | null
        }
        Insert: {
          created_at?: string
          id: string
          name?: string
          phone?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          phone?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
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
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      mark_policy_renewed: {
        Args: {
          _new_premium: number
          _new_renewal_date: string
          _policy_id: string
        }
        Returns: undefined
      }
      refresh_policy_statuses: { Args: never; Returns: undefined }
    }
    Enums: {
      app_role: "admin" | "agent"
      call_outcome:
        | "Connected"
        | "No Answer"
        | "Busy"
        | "Wrong Number"
        | "Call Back Later"
      call_response:
        | "Will Renew"
        | "Needs Time"
        | "Not Interested"
        | "Switched Insurer"
        | "Already Renewed"
      payment_frequency: "Yearly" | "Half-yearly" | "Quarterly" | "Monthly"
      policy_status:
        | "Active"
        | "Renewal Due"
        | "Overdue"
        | "Renewed"
        | "Lapsed"
        | "Cancelled"
      policy_type:
        | "Health"
        | "Life"
        | "Term"
        | "Motor"
        | "Two-wheeler"
        | "Travel"
        | "Home"
        | "Other"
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
      app_role: ["admin", "agent"],
      call_outcome: [
        "Connected",
        "No Answer",
        "Busy",
        "Wrong Number",
        "Call Back Later",
      ],
      call_response: [
        "Will Renew",
        "Needs Time",
        "Not Interested",
        "Switched Insurer",
        "Already Renewed",
      ],
      payment_frequency: ["Yearly", "Half-yearly", "Quarterly", "Monthly"],
      policy_status: [
        "Active",
        "Renewal Due",
        "Overdue",
        "Renewed",
        "Lapsed",
        "Cancelled",
      ],
      policy_type: [
        "Health",
        "Life",
        "Term",
        "Motor",
        "Two-wheeler",
        "Travel",
        "Home",
        "Other",
      ],
    },
  },
} as const
