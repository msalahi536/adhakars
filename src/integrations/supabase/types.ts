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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      beta_disputes: {
        Row: {
          created_at: string
          id: string
          issue: string | null
          mark: string
          session_id: string
          tester_id: string
          word_key: string
          word_text: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          issue?: string | null
          mark: string
          session_id: string
          tester_id: string
          word_key: string
          word_text: string
        }
        Update: {
          created_at?: string
          id?: string
          issue?: string | null
          mark?: string
          session_id?: string
          tester_id?: string
          word_key?: string
          word_text?: string
        }
        Relationships: [
          {
            foreignKeyName: "beta_disputes_tester_id_fkey"
            columns: ["tester_id"]
            isOneToOne: false
            referencedRelation: "beta_testers"
            referencedColumns: ["id"]
          },
        ]
      }
      beta_sessions: {
        Row: {
          created_at: string
          duration: number
          first_ayah: number | null
          gold_count: number
          grey_count: number
          id: string
          last_ayah: number | null
          passages: NonNullable<Json>
          red_count: number
          reviewed: boolean
          reviewed_at: string | null
          sitting_id: string
          storage_path: string
          surah: number | null
          teacher: string | null
          teacher_labels: NonNullable<Json>
          teacher_notes: string | null
          tester_id: string
          tester_name: string
          uploaded_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration?: number
          first_ayah?: number | null
          gold_count?: number
          grey_count?: number
          id?: string
          last_ayah?: number | null
          passages?: NonNullable<Json>
          red_count?: number
          reviewed?: boolean
          reviewed_at?: string | null
          sitting_id: string
          storage_path: string
          surah?: number | null
          teacher?: string | null
          teacher_labels?: NonNullable<Json>
          teacher_notes?: string | null
          tester_id: string
          tester_name: string
          uploaded_at?: string | null
        }
        Update: {
          created_at?: string
          duration?: number
          first_ayah?: number | null
          gold_count?: number
          grey_count?: number
          id?: string
          last_ayah?: number | null
          passages?: NonNullable<Json>
          red_count?: number
          reviewed?: boolean
          reviewed_at?: string | null
          sitting_id?: string
          storage_path?: string
          surah?: number | null
          teacher?: string | null
          teacher_labels?: NonNullable<Json>
          teacher_notes?: string | null
          tester_id?: string
          tester_name?: string
          uploaded_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "beta_sessions_tester_id_fkey"
            columns: ["tester_id"]
            isOneToOne: false
            referencedRelation: "beta_testers"
            referencedColumns: ["id"]
          },
        ]
      }
      beta_testers: {
        Row: {
          consented_at: string
          created_at: string
          credential_hash: string
          id: string
          name: string
          teacher: string | null
          under_18: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          consented_at?: string
          created_at?: string
          credential_hash: string
          id?: string
          name: string
          teacher?: string | null
          under_18?: boolean
          updated_at?: string
        }
        Update: {
          consented_at?: string
          created_at?: string
          credential_hash?: string
          id?: string
          name?: string
          teacher?: string | null
          under_18?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      dhikr_recitations: {
        Row: {
          dhikr_id: string
          file_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          dhikr_id: string
          file_id: string
          updated_at?: string
        }
        Update: {
          dhikr_id?: string
          file_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dhikr_recitations_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "recitation_files"
            referencedColumns: ["id"]
          },
        ]
      }
      giveaway_entries: {
        Row: {
          created_at: string
          device_id: string
          dhikr: number
          email: string
          goals: string[]
          id: string
          referrals: number
          surahs: number
          tickets: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_id: string
          dhikr?: number
          email: string
          goals?: string[]
          id?: string
          referrals?: number
          surahs?: number
          tickets?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          device_id?: string
          dhikr?: number
          email?: string
          goals?: string[]
          id?: string
          referrals?: number
          surahs?: number
          tickets?: number
          updated_at?: string
        }
        Relationships: []
      }
      giveaway_referrals: {
        Row: {
          created_at: string
          id: string
          ref_code: string
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ref_code: string
          visitor_id: string
        }
        Update: {
          created_at?: string
          id?: string
          ref_code?: string
          visitor_id?: string
        }
        Relationships: []
      }
      hifz_backups: {
        Row: {
          state: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          state?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          state?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      hifz_sample_consents: {
        Row: {
          adult_confirmed: boolean
          consented_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          adult_confirmed?: boolean
          consented_at?: string
          user_id: string
        }
        Update: {
          adult_confirmed?: boolean
          consented_at?: string
          user_id?: string
        }
        Relationships: []
      }
      hifz_samples: {
        Row: {
          consent_at: string | null
          consented_at: string
          created_at: string
          file_path: string | null
          first_ayah: number | null
          id: string
          last_ayah: number | null
          note: string
          passages: NonNullable<Json>
          path: string
          sura: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          consent_at?: string | null
          consented_at: string
          created_at?: string
          file_path?: string | null
          first_ayah?: number | null
          id?: string
          last_ayah?: number | null
          note?: string
          passages: NonNullable<Json>
          path: string
          sura?: number | null
          user_id: string
        }
        Update: {
          consent_at?: string | null
          consented_at?: string
          created_at?: string
          file_path?: string | null
          first_ayah?: number | null
          id?: string
          last_ayah?: number | null
          note?: string
          passages?: NonNullable<Json>
          path?: string
          sura?: number | null
          user_id?: string
        }
        Relationships: []
      }
      isnad_names: {
        Row: {
          ar: string
          created_at: string
          en: string
        }
        ComputedFields: never
        Insert: {
          ar: string
          created_at?: string
          en: string
        }
        Update: {
          ar?: string
          created_at?: string
          en?: string
        }
        Relationships: []
      }
      recitation_files: {
        Row: {
          created_at: string
          id: string
          name: string
          path: string
          size: number | null
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          path: string
          size?: number | null
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          path?: string
          size?: number | null
          url?: string
        }
        Relationships: []
      }
      suggestions: {
        Row: {
          body: string
          contact: string | null
          created_at: string
          id: string
          kind: string
          meta: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          body: string
          contact?: string | null
          created_at?: string
          id?: string
          kind?: string
          meta?: NonNullable<Json>
        }
        Update: {
          body?: string
          contact?: string | null
          created_at?: string
          id?: string
          kind?: string
          meta?: NonNullable<Json>
        }
        Relationships: []
      }
      teacher_labels: {
        Row: {
          app_issue: string | null
          app_status: string
          created_at: string
          id: string
          note: string | null
          session_id: string
          teacher_type: string | null
          teacher_verdict: string
          word_key: string
          word_text: string
        }
        ComputedFields: never
        Insert: {
          app_issue?: string | null
          app_status: string
          created_at?: string
          id?: string
          note?: string | null
          session_id: string
          teacher_type?: string | null
          teacher_verdict: string
          word_key: string
          word_text: string
        }
        Update: {
          app_issue?: string | null
          app_status?: string
          created_at?: string
          id?: string
          note?: string | null
          session_id?: string
          teacher_type?: string | null
          teacher_verdict?: string
          word_key?: string
          word_text?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_labels_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "beta_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      widget_content: {
        Row: {
          arabic_text: string
          category: string
          created_at: string
          display_order: number | null
          id: string
          is_active: boolean
          reference: string | null
          reward_note: string | null
          translation: string
          transliteration: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          arabic_text: string
          category: string
          created_at?: string
          display_order?: number | null
          id?: string
          is_active?: boolean
          reference?: string | null
          reward_note?: string | null
          translation: string
          transliteration?: string | null
          updated_at?: string
        }
        Update: {
          arabic_text?: string
          category?: string
          created_at?: string
          display_order?: number | null
          id?: string
          is_active?: boolean
          reference?: string | null
          reward_note?: string | null
          translation?: string
          transliteration?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      widget_daily_assignments: {
        Row: {
          content: NonNullable<Json>
          date: string
          updated_at: string
          widget_type: string
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          date: string
          updated_at?: string
          widget_type: string
        }
        Update: {
          content?: NonNullable<Json>
          date?: string
          updated_at?: string
          widget_type?: string
        }
        Relationships: []
      }
      widget_schedule: {
        Row: {
          current_content_id: string | null
          id: string
          rotation_mode: string
          updated_at: string
          widget_type: string
        }
        ComputedFields: never
        Insert: {
          current_content_id?: string | null
          id?: string
          rotation_mode?: string
          updated_at?: string
          widget_type: string
        }
        Update: {
          current_content_id?: string | null
          id?: string
          rotation_mode?: string
          updated_at?: string
          widget_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "widget_schedule_current_content_id_fkey"
            columns: ["current_content_id"]
            isOneToOne: false
            referencedRelation: "widget_content"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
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
