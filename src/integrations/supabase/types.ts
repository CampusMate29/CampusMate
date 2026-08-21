export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15";
  };
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          details: Json | null;
          entity_id: string | null;
          entity_type: string | null;
          id: string;
        };
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          details?: Json | null;
          entity_id?: string | null;
          entity_type?: string | null;
          id?: string;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          details?: Json | null;
          entity_id?: string | null;
          entity_type?: string | null;
          id?: string;
        };
        Relationships: [];
      };
      branches: {
        Row: {
          course_id: string;
          created_at: string;
          description: string | null;
          id: string;
          name: string;
          slug: string;
          updated_at: string;
        };
        Insert: {
          course_id: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          name: string;
          slug: string;
          updated_at?: string;
        };
        Update: {
          course_id?: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          name?: string;
          slug?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "branches_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
          },
        ];
      };
      categories: {
        Row: {
          created_at: string;
          description: string | null;
          icon: string | null;
          id: string;
          is_active: boolean;
          name: string;
          slug: string;
          sort_order: number;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          description?: string | null;
          icon?: string | null;
          id?: string;
          is_active?: boolean;
          name: string;
          slug: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          icon?: string | null;
          id?: string;
          is_active?: boolean;
          name?: string;
          slug?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      courses: {
        Row: {
          created_at: string;
          description: string | null;
          id: string;
          name: string;
          slug: string;
          university_id: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          description?: string | null;
          id?: string;
          name: string;
          slug: string;
          university_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          id?: string;
          name?: string;
          slug?: string;
          university_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "courses_university_id_fkey";
            columns: ["university_id"];
            isOneToOne: false;
            referencedRelation: "universities";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          body: string | null;
          created_at: string;
          id: string;
          is_read: boolean;
          link: string | null;
          title: string;
          type: string | null;
          user_id: string;
        };
        Insert: {
          body?: string | null;
          created_at?: string;
          id?: string;
          is_read?: boolean;
          link?: string | null;
          title: string;
          type?: string | null;
          user_id?: string;
        };
        Update: {
          body?: string | null;
          created_at?: string;
          id?: string;
          is_read?: boolean;
          link?: string | null;
          title?: string;
          type?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      payments: {
        Row: {
          amount: number;
          created_at: string;
          id: string;
          paid_at: string | null;
          razorpay_order_id: string | null;
          razorpay_payment_id: string | null;
          razorpay_signature: string | null;
          request_id: string;
          status: Database["public"]["Enums"]["payment_status"];
          type: Database["public"]["Enums"]["payment_type"];
          updated_at: string;
          user_id: string;
        };
        Insert: {
          amount: number;
          created_at?: string;
          id?: string;
          paid_at?: string | null;
          razorpay_order_id?: string | null;
          razorpay_payment_id?: string | null;
          razorpay_signature?: string | null;
          request_id: string;
          status?: Database["public"]["Enums"]["payment_status"];
          type: Database["public"]["Enums"]["payment_type"];
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          id?: string;
          paid_at?: string | null;
          razorpay_order_id?: string | null;
          razorpay_payment_id?: string | null;
          razorpay_signature?: string | null;
          request_id?: string;
          status?: Database["public"]["Enums"]["payment_status"];
          type?: Database["public"]["Enums"]["payment_type"];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payments_request_id_fkey";
            columns: ["request_id"];
            isOneToOne: false;
            referencedRelation: "requests";
            referencedColumns: ["id"];
          },
        ];
      };
      pricing_adjustments: {
        Row: {
          amount: number;
          created_at: string;
          id: string;
          label: string;
          request_id: string;
          type: Database["public"]["Enums"]["adjustment_type"];
        };
        Insert: {
          amount: number;
          created_at?: string;
          id?: string;
          label: string;
          request_id: string;
          type: Database["public"]["Enums"]["adjustment_type"];
        };
        Update: {
          amount?: number;
          created_at?: string;
          id?: string;
          label?: string;
          request_id?: string;
          type?: Database["public"]["Enums"]["adjustment_type"];
        };
        Relationships: [
          {
            foreignKeyName: "pricing_adjustments_request_id_fkey";
            columns: ["request_id"];
            isOneToOne: false;
            referencedRelation: "requests";
            referencedColumns: ["id"];
          },
        ];
      };
      priority_rules: {
        Row: {
          created_at: string;
          description: string | null;
          id: string;
          is_active: boolean;
          label: string;
          level: Database["public"]["Enums"]["priority_level"];
          fixed_charge: number;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          label: string;
          level: Database["public"]["Enums"]["priority_level"];
          fixed_charge?: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          label?: string;
          level?: Database["public"]["Enums"]["priority_level"];
          fixed_charge?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          blocked_at: string | null;
          blocked_reason: string | null;
          created_at: string;
          email: string;
          full_name: string;
          id: string;
          is_blocked: boolean;
          phone: string | null;
          role: Database["public"]["Enums"]["user_role"];
          updated_at: string;
        };
        Insert: {
          avatar_url?: string | null;
          blocked_at?: string | null;
          blocked_reason?: string | null;
          created_at?: string;
          email: string;
          full_name: string;
          id?: string;
          is_blocked?: boolean;
          phone?: string | null;
          role?: Database["public"]["Enums"]["user_role"];
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          blocked_at?: string | null;
          blocked_reason?: string | null;
          created_at?: string;
          email?: string;
          full_name?: string;
          id?: string;
          is_blocked?: boolean;
          phone?: string | null;
          role?: Database["public"]["Enums"]["user_role"];
          updated_at?: string;
        };
        Relationships: [];
      };
      request_files: {
        Row: {
          created_at: string;
          file_name: string;
          file_size: number | null;
          id: string;
          is_deliverable: boolean;
          mime_type: string | null;
          request_id: string;
          storage_bucket: string;
          storage_path: string;
          uploaded_by: string;
        };
        Insert: {
          created_at?: string;
          file_name: string;
          file_size?: number | null;
          id?: string;
          is_deliverable?: boolean;
          mime_type?: string | null;
          request_id: string;
          storage_bucket?: string;
          storage_path: string;
          uploaded_by?: string;
        };
        Update: {
          created_at?: string;
          file_name?: string;
          file_size?: number | null;
          id?: string;
          is_deliverable?: boolean;
          mime_type?: string | null;
          request_id?: string;
          storage_bucket?: string;
          storage_path?: string;
          uploaded_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: "request_files_request_id_fkey";
            columns: ["request_id"];
            isOneToOne: false;
            referencedRelation: "requests";
            referencedColumns: ["id"];
          },
        ];
      };
      request_messages: {
        Row: {
          body: string;
          created_at: string;
          id: string;
          is_from_admin: boolean;
          read_at: string | null;
          request_id: string;
          sender_id: string;
        };
        Insert: {
          body: string;
          created_at?: string;
          id?: string;
          is_from_admin?: boolean;
          read_at?: string | null;
          request_id: string;
          sender_id?: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          id?: string;
          is_from_admin?: boolean;
          read_at?: string | null;
          request_id?: string;
          sender_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "request_messages_request_id_fkey";
            columns: ["request_id"];
            isOneToOne: false;
            referencedRelation: "requests";
            referencedColumns: ["id"];
          },
        ];
      };
      requests: {
        Row: {
          admin_notes: string | null;
          advance_percent: number;
          budget: number | null;
          cancellation_reason: string | null;
          cancelled_at: string | null;
          delivered_at: string | null;
          college_requirements: string | null;
          completed_at: string | null;
          created_at: string;
          deadline: string | null;
          description: string;
          features: string | null;
          final_price: number | null;
          formatting: string | null;
          id: string;
          is_negotiation: boolean;
          negotiation_note: string | null;
          quote_confirmed_at: string | null;
          quote_rejected_at: string | null;
          pages: string | null;
          page_count: number | null;
          copy_format: string | null;
          price_high: number | null;
          price_low: number | null;
          priority: Database["public"]["Enums"]["priority_level"];
          service_id: string;
          status: Database["public"]["Enums"]["request_status"];
          technology: string | null;
          title: string;
          topic: string | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          admin_notes?: string | null;
          advance_percent?: number;
          budget?: number | null;
          cancellation_reason?: string | null;
          cancelled_at?: string | null;
          completed_at?: string | null;
          delivered_at?: string | null;
          college_requirements?: string | null;
          created_at?: string;
          deadline?: string | null;
          description: string;
          features?: string | null;
          final_price?: number | null;
          formatting?: string | null;
          id?: string;
          is_negotiation?: boolean;
          negotiation_note?: string | null;
          quote_confirmed_at?: string | null;
          quote_rejected_at?: string | null;
          pages?: string | null;
          page_count?: number | null;
          copy_format?: string | null;
          price_high?: number | null;
          price_low?: number | null;
          priority?: Database["public"]["Enums"]["priority_level"];
          service_id: string;
          status?: Database["public"]["Enums"]["request_status"];
          technology?: string | null;
          title: string;
          topic?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          admin_notes?: string | null;
          advance_percent?: number;
          budget?: number | null;
          cancellation_reason?: string | null;
          cancelled_at?: string | null;
          completed_at?: string | null;
          delivered_at?: string | null;
          college_requirements?: string | null;
          created_at?: string;
          deadline?: string | null;
          description?: string;
          features?: string | null;
          final_price?: number | null;
          formatting?: string | null;
          id?: string;
          is_negotiation?: boolean;
          negotiation_note?: string | null;
          quote_confirmed_at?: string | null;
          quote_rejected_at?: string | null;
          pages?: string | null;
          page_count?: number | null;
          copy_format?: string | null;
          price_high?: number | null;
          price_low?: number | null;
          priority?: Database["public"]["Enums"]["priority_level"];
          service_id?: string;
          status?: Database["public"]["Enums"]["request_status"];
          technology?: string | null;
          title?: string;
          topic?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "requests_service_id_fkey";
            columns: ["service_id"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["id"];
          },
        ];
      };
      resource_files: {
        Row: {
          created_at: string;
          file_name: string;
          file_size: number | null;
          id: string;
          mime_type: string | null;
          resource_id: string;
          storage_path: string;
        };
        Insert: {
          created_at?: string;
          file_name: string;
          file_size?: number | null;
          id?: string;
          mime_type?: string | null;
          resource_id: string;
          storage_path: string;
        };
        Update: {
          created_at?: string;
          file_name?: string;
          file_size?: number | null;
          id?: string;
          mime_type?: string | null;
          resource_id?: string;
          storage_path?: string;
        };
        Relationships: [
          {
            foreignKeyName: "resource_files_resource_id_fkey";
            columns: ["resource_id"];
            isOneToOne: false;
            referencedRelation: "resources";
            referencedColumns: ["id"];
          },
        ];
      };
      resources: {
        Row: {
          created_at: string;
          description: string | null;
          id: string;
          is_published: boolean;
          price: number;
          slug: string;
          subject_id: string;
          title: string;
          type: string;
          updated_at: string;
          visibility: Database["public"]["Enums"]["resource_visibility"];
        };
        Insert: {
          created_at?: string;
          description?: string | null;
          id?: string;
          is_published?: boolean;
          price?: number;
          slug: string;
          subject_id: string;
          title: string;
          type?: string;
          updated_at?: string;
          visibility?: Database["public"]["Enums"]["resource_visibility"];
        };
        Update: {
          created_at?: string;
          description?: string | null;
          id?: string;
          is_published?: boolean;
          price?: number;
          slug?: string;
          subject_id?: string;
          title?: string;
          type?: string;
          updated_at?: string;
          visibility?: Database["public"]["Enums"]["resource_visibility"];
        };
        Relationships: [
          {
            foreignKeyName: "resources_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
        ];
      };
      resource_purchases: {
        Row: {
          amount: number;
          created_at: string;
          id: string;
          paid_at: string | null;
          razorpay_order_id: string | null;
          razorpay_payment_id: string | null;
          razorpay_signature: string | null;
          resource_id: string;
          status: Database["public"]["Enums"]["payment_status"];
          updated_at: string;
          user_id: string;
        };
        Insert: {
          amount: number;
          created_at?: string;
          id?: string;
          paid_at?: string | null;
          razorpay_order_id?: string | null;
          razorpay_payment_id?: string | null;
          razorpay_signature?: string | null;
          resource_id: string;
          status?: Database["public"]["Enums"]["payment_status"];
          updated_at?: string;
          user_id: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          id?: string;
          paid_at?: string | null;
          razorpay_order_id?: string | null;
          razorpay_payment_id?: string | null;
          razorpay_signature?: string | null;
          resource_id?: string;
          status?: Database["public"]["Enums"]["payment_status"];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "resource_purchases_resource_id_fkey";
            columns: ["resource_id"];
            isOneToOne: false;
            referencedRelation: "resources";
            referencedColumns: ["id"];
          },
        ];
      };
      semesters: {
        Row: {
          branch_id: string;
          created_at: string;
          id: string;
          name: string;
          slug: string;
          sort_order: number;
          updated_at: string;
        };
        Insert: {
          branch_id: string;
          created_at?: string;
          id?: string;
          name: string;
          slug: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          branch_id?: string;
          created_at?: string;
          id?: string;
          name?: string;
          slug?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "semesters_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          },
        ];
      };
      services: {
        Row: {
          advance_percent: number;
          base_price: number;
          category_id: string;
          created_at: string;
          description: string | null;
          id: string;
          is_active: boolean;
          name: string;
          per_page_rate: number | null;
          pricing_mode: string;
          slug: string;
          sort_order: number;
          updated_at: string;
        };
        Insert: {
          advance_percent?: number;
          base_price?: number;
          category_id: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          name: string;
          per_page_rate?: number | null;
          pricing_mode?: string;
          slug: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          advance_percent?: number;
          base_price?: number;
          category_id?: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          name?: string;
          per_page_rate?: number | null;
          pricing_mode?: string;
          slug?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "services_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      status_history: {
        Row: {
          changed_by: string | null;
          created_at: string;
          id: string;
          note: string | null;
          request_id: string;
          status: Database["public"]["Enums"]["request_status"];
        };
        Insert: {
          changed_by?: string | null;
          created_at?: string;
          id?: string;
          note?: string | null;
          request_id: string;
          status: Database["public"]["Enums"]["request_status"];
        };
        Update: {
          changed_by?: string | null;
          created_at?: string;
          id?: string;
          note?: string | null;
          request_id?: string;
          status?: Database["public"]["Enums"]["request_status"];
        };
        Relationships: [
          {
            foreignKeyName: "status_history_request_id_fkey";
            columns: ["request_id"];
            isOneToOne: false;
            referencedRelation: "requests";
            referencedColumns: ["id"];
          },
        ];
      };
      subjects: {
        Row: {
          code: string | null;
          created_at: string;
          description: string | null;
          id: string;
          name: string;
          semester_id: string;
          slug: string;
          updated_at: string;
        };
        Insert: {
          code?: string | null;
          created_at?: string;
          description?: string | null;
          id?: string;
          name: string;
          semester_id: string;
          slug: string;
          updated_at?: string;
        };
        Update: {
          code?: string | null;
          created_at?: string;
          description?: string | null;
          id?: string;
          name?: string;
          semester_id?: string;
          slug?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "subjects_semester_id_fkey";
            columns: ["semester_id"];
            isOneToOne: false;
            referencedRelation: "semesters";
            referencedColumns: ["id"];
          },
        ];
      };
      universities: {
        Row: {
          created_at: string;
          description: string | null;
          id: string;
          name: string;
          slug: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          description?: string | null;
          id?: string;
          name: string;
          slug: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          id?: string;
          name?: string;
          slug?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      is_admin: { Args: never; Returns: boolean };
      current_profile_role: {
        Args: never;
        Returns: Database["public"]["Enums"]["user_role"];
      };
      cancel_request: {
        Args: { p_request_id: string; p_reason: string };
        Returns: Database["public"]["Tables"]["requests"]["Row"];
      };
      negotiate_request: {
        Args: {
          p_request_id: string;
          p_price_low: number;
          p_price_high: number;
          p_note: string;
        };
        Returns: Database["public"]["Tables"]["requests"]["Row"];
      };
      update_student_request: {
        Args: {
          p_request_id: string;
          p_service_id: string;
          p_title: string;
          p_description: string;
          p_topic: string;
          p_technology: string;
          p_features: string;
          p_pages: string;
          p_formatting: string;
          p_college_requirements: string;
          p_deadline: string | null;
          p_priority: Database["public"]["Enums"]["priority_level"];
          p_page_count?: number | null;
          p_copy_format?: string | null;
        };
        Returns: Database["public"]["Tables"]["requests"]["Row"];
      };
      set_user_blocked: {
        Args: { p_user_id: string; p_blocked: boolean; p_reason?: string | null };
        Returns: Database["public"]["Tables"]["profiles"]["Row"];
      };
      confirm_request_quote: {
        Args: { p_request_id: string };
        Returns: Database["public"]["Tables"]["requests"]["Row"];
      };
      reject_request_quote: {
        Args: { p_request_id: string; p_reason: string };
        Returns: Database["public"]["Tables"]["requests"]["Row"];
      };
    };
    Enums: {
      adjustment_type: "complexity" | "feature" | "urgency" | "other";
      payment_status: "pending" | "paid" | "failed" | "refunded";
      payment_type: "advance" | "final";
      priority_level: "standard" | "priority" | "urgent";
      request_status:
        | "submitted"
        | "under_review"
        | "price_confirmed"
        | "awaiting_advance"
        | "in_progress"
        | "review"
        | "completed"
        | "awaiting_final_payment"
        | "delivered"
        | "rejected"
        | "cancelled";
      resource_visibility: "free" | "paid";
      user_role: "student" | "admin";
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      adjustment_type: ["complexity", "feature", "urgency", "other"],
      payment_status: ["pending", "paid", "failed", "refunded"],
      payment_type: ["advance", "final"],
      priority_level: ["standard", "priority", "urgent"],
      request_status: [
        "submitted",
        "under_review",
        "price_confirmed",
        "awaiting_advance",
        "in_progress",
        "review",
        "completed",
        "awaiting_final_payment",
        "delivered",
        "rejected",
        "cancelled",
      ],
      resource_visibility: ["free", "paid"],
      user_role: ["student", "admin"],
    },
  },
} as const;
