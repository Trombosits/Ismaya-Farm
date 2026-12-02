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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      birth_offspring: {
        Row: {
          birth_record_id: number
          id: number
          livestock_id: number
        }
        ComputedFields: never
        Insert: {
          birth_record_id: number
          id?: number
          livestock_id: number
        }
        Update: {
          birth_record_id?: number
          id?: number
          livestock_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_birth_offspring_birth_record"
            columns: ["birth_record_id"]
            isOneToOne: false
            referencedRelation: "birth_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_birth_offspring_livestock"
            columns: ["livestock_id"]
            isOneToOne: false
            referencedRelation: "livestock"
            referencedColumns: ["id"]
          },
        ]
      }
      birth_records: {
        Row: {
          birth_date: string
          created_at: string
          father_id: number | null
          id: number
          mother_id: number
          notes: string | null
          number_of_offspring: number
          reproduction_id: number | null
        }
        ComputedFields: never
        Insert: {
          birth_date: string
          created_at?: string
          father_id?: number | null
          id?: number
          mother_id: number
          notes?: string | null
          number_of_offspring?: number
          reproduction_id?: number | null
        }
        Update: {
          birth_date?: string
          created_at?: string
          father_id?: number | null
          id?: number
          mother_id?: number
          notes?: string | null
          number_of_offspring?: number
          reproduction_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "birth_records_reproduction_id_fkey"
            columns: ["reproduction_id"]
            isOneToOne: false
            referencedRelation: "livestock_reproduction_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_birth_records_father"
            columns: ["father_id"]
            isOneToOne: false
            referencedRelation: "livestock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_birth_records_mother"
            columns: ["mother_id"]
            isOneToOne: false
            referencedRelation: "livestock"
            referencedColumns: ["id"]
          },
        ]
      }
      egg_collection_records: {
        Row: {
          collection_date: string
          created_at: string
          id: number
          notes: string | null
          quantity: number
          species_id: number
        }
        ComputedFields: never
        Insert: {
          collection_date: string
          created_at?: string
          id?: number
          notes?: string | null
          quantity?: number
          species_id: number
        }
        Update: {
          collection_date?: string
          created_at?: string
          id?: number
          notes?: string | null
          quantity?: number
          species_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_egg_collection_species"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "livestock_species"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_inventory_transactions: {
        Row: {
          created_at: string
          feed_type_id: number
          id: number
          notes: string | null
          quantity: number
          reference_id: number | null
          reference_type: string | null
          transaction_date: string
          transaction_type: string
          unit_price: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          feed_type_id: number
          id?: number
          notes?: string | null
          quantity?: number
          reference_id?: number | null
          reference_type?: string | null
          transaction_date: string
          transaction_type: string
          unit_price?: number | null
        }
        Update: {
          created_at?: string
          feed_type_id?: number
          id?: number
          notes?: string | null
          quantity?: number
          reference_id?: number | null
          reference_type?: string | null
          transaction_date?: string
          transaction_type?: string
          unit_price?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_feed_inventory_transactions_feed_type"
            columns: ["feed_type_id"]
            isOneToOne: false
            referencedRelation: "feed_types"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_purchases: {
        Row: {
          created_at: string
          id: number
          invoice_number: string | null
          notes: string | null
          purchase_date: string
          supplier: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          invoice_number?: string | null
          notes?: string | null
          purchase_date: string
          supplier: string
        }
        Update: {
          created_at?: string
          id?: number
          invoice_number?: string | null
          notes?: string | null
          purchase_date?: string
          supplier?: string
        }
        Relationships: []
      }
      feed_purchases_items: {
        Row: {
          feed_type_id: number
          id: number
          purchase_id: number
          quantity: number
          subtotal: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          feed_type_id: number
          id?: number
          purchase_id: number
          quantity?: number
          subtotal?: number
          unit_price?: number
        }
        Update: {
          feed_type_id?: number
          id?: number
          purchase_id?: number
          quantity?: number
          subtotal?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_feed_purchase_items_feed_type"
            columns: ["feed_type_id"]
            isOneToOne: false
            referencedRelation: "feed_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_feed_purchase_items_purchase"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "feed_purchases"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_types: {
        Row: {
          created_at: string
          id: number
          is_active: boolean
          minimum_stock: number
          name: string
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          is_active?: boolean
          minimum_stock?: number
          name: string
          unit: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: number
          is_active?: boolean
          minimum_stock?: number
          name?: string
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      hatchery_batches: {
        Row: {
          batch_code: string | null
          created_at: string
          egg_quantity: number
          expected_hatch_date: string | null
          id: number
          notes: string | null
          species_id: number
          start_date: string
          status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batch_code?: string | null
          created_at?: string
          egg_quantity?: number
          expected_hatch_date?: string | null
          id?: number
          notes?: string | null
          species_id: number
          start_date: string
          status?: string | null
          updated_at?: string
        }
        Update: {
          batch_code?: string | null
          created_at?: string
          egg_quantity?: number
          expected_hatch_date?: string | null
          id?: number
          notes?: string | null
          species_id?: number
          start_date?: string
          status?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_hatchery_batches_species"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "livestock_species"
            referencedColumns: ["id"]
          },
        ]
      }
      hatchery_candling_records: {
        Row: {
          age_days: number | null
          batch_id: number
          candling_date: string
          created_at: string
          dead_embryo_count: number
          fertile_count: number
          id: number
          infertile_count: number
          notes: string | null
        }
        ComputedFields: never
        Insert: {
          age_days?: number | null
          batch_id: number
          candling_date: string
          created_at?: string
          dead_embryo_count?: number
          fertile_count?: number
          id?: number
          infertile_count?: number
          notes?: string | null
        }
        Update: {
          age_days?: number | null
          batch_id?: number
          candling_date?: string
          created_at?: string
          dead_embryo_count?: number
          fertile_count?: number
          id?: number
          infertile_count?: number
          notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_hatchery_candling_batch"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "hatchery_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      hatchery_result: {
        Row: {
          batch_id: number
          created_at: string
          failed_count: number
          hatch_date: string
          hatched_count: number
          id: number
          notes: string | null
          survival_count: number
        }
        ComputedFields: never
        Insert: {
          batch_id: number
          created_at?: string
          failed_count?: number
          hatch_date: string
          hatched_count?: number
          id?: number
          notes?: string | null
          survival_count?: number
        }
        Update: {
          batch_id?: number
          created_at?: string
          failed_count?: number
          hatch_date?: string
          hatched_count?: number
          id?: number
          notes?: string | null
          survival_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_hatchery_result_batch"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "hatchery_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      livestock: {
        Row: {
          acquisition_date: string | null
          acquisition_type: string | null
          birth_date: string | null
          breed_id: number | null
          created_at: string
          father_id: number | null
          id: number
          mother_id: number | null
          notes: string | null
          sex: string
          species_id: number
          status: string
          tag_code: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acquisition_date?: string | null
          acquisition_type?: string | null
          birth_date?: string | null
          breed_id?: number | null
          created_at?: string
          father_id?: number | null
          id?: number
          mother_id?: number | null
          notes?: string | null
          sex: string
          species_id: number
          status?: string
          tag_code: string
          updated_at?: string
        }
        Update: {
          acquisition_date?: string | null
          acquisition_type?: string | null
          birth_date?: string | null
          breed_id?: number | null
          created_at?: string
          father_id?: number | null
          id?: number
          mother_id?: number | null
          notes?: string | null
          sex?: string
          species_id?: number
          status?: string
          tag_code?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_livestock_father"
            columns: ["father_id"]
            isOneToOne: false
            referencedRelation: "livestock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_livestock_mother"
            columns: ["mother_id"]
            isOneToOne: false
            referencedRelation: "livestock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_livestock_species"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "livestock_species"
            referencedColumns: ["id"]
          },
        ]
      }
      livestock_batches: {
        Row: {
          acquisition_date: string | null
          acquisition_type: string | null
          batch_code: string
          breed_id: number | null
          created_at: string
          id: number
          notes: string | null
          quantity: number
          species_id: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acquisition_date?: string | null
          acquisition_type?: string | null
          batch_code: string
          breed_id?: number | null
          created_at?: string
          id?: number
          notes?: string | null
          quantity?: number
          species_id: number
          status?: string
          updated_at?: string
        }
        Update: {
          acquisition_date?: string | null
          acquisition_type?: string | null
          batch_code?: string
          breed_id?: number | null
          created_at?: string
          id?: number
          notes?: string | null
          quantity?: number
          species_id?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_livestock_batches_species"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "livestock_species"
            referencedColumns: ["id"]
          },
        ]
      }
      livestock_batches_transactions: {
        Row: {
          batch_id: number
          created_at: string
          id: number
          notes: string | null
          quantity: number
          transaction_date: string
          transaction_type: string
        }
        ComputedFields: never
        Insert: {
          batch_id: number
          created_at?: string
          id?: number
          notes?: string | null
          quantity?: number
          transaction_date: string
          transaction_type: string
        }
        Update: {
          batch_id?: number
          created_at?: string
          id?: number
          notes?: string | null
          quantity?: number
          transaction_date?: string
          transaction_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_livestock_batch_transactions_batch"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      livestock_breeds: {
        Row: {
          code: string | null
          created_at: string
          id: number
          name: string
          species_id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          created_at?: string
          id?: number
          name: string
          species_id: number
          updated_at?: string
        }
        Update: {
          code?: string | null
          created_at?: string
          id?: number
          name?: string
          species_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "livestock_breeds_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "livestock_species"
            referencedColumns: ["id"]
          },
        ]
      }
      livestock_death_records: {
        Row: {
          cause: string | null
          created_at: string
          death_date: string
          id: number
          livestock_id: number
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cause?: string | null
          created_at?: string
          death_date: string
          id?: number
          livestock_id: number
          notes?: string | null
          updated_at?: string
        }
        Update: {
          cause?: string | null
          created_at?: string
          death_date?: string
          id?: number
          livestock_id?: number
          notes?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_livestock_death_records_livestock"
            columns: ["livestock_id"]
            isOneToOne: false
            referencedRelation: "livestock"
            referencedColumns: ["id"]
          },
        ]
      }
      livestock_health_records: {
        Row: {
          condition: string | null
          created_at: string
          diagnosis: string | null
          id: number
          livestock_id: number
          notes: string | null
          record_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          condition?: string | null
          created_at?: string
          diagnosis?: string | null
          id?: number
          livestock_id: number
          notes?: string | null
          record_date: string
          updated_at?: string
        }
        Update: {
          condition?: string | null
          created_at?: string
          diagnosis?: string | null
          id?: number
          livestock_id?: number
          notes?: string | null
          record_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_livestock_health_records_livestock"
            columns: ["livestock_id"]
            isOneToOne: false
            referencedRelation: "livestock"
            referencedColumns: ["id"]
          },
        ]
      }
      livestock_reproduction_records: {
        Row: {
          actual_birth_date: string | null
          created_at: string
          expected_birth_date: string | null
          female_livestock_id: number
          id: number
          male_livestock_id: number | null
          mating_date: string | null
          notes: string | null
          pregnancy_date: string | null
          status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actual_birth_date?: string | null
          created_at?: string
          expected_birth_date?: string | null
          female_livestock_id: number
          id?: number
          male_livestock_id?: number | null
          mating_date?: string | null
          notes?: string | null
          pregnancy_date?: string | null
          status?: string | null
          updated_at?: string
        }
        Update: {
          actual_birth_date?: string | null
          created_at?: string
          expected_birth_date?: string | null
          female_livestock_id?: number
          id?: number
          male_livestock_id?: number | null
          mating_date?: string | null
          notes?: string | null
          pregnancy_date?: string | null
          status?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_reproduction_female"
            columns: ["female_livestock_id"]
            isOneToOne: false
            referencedRelation: "livestock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_reproduction_male"
            columns: ["male_livestock_id"]
            isOneToOne: false
            referencedRelation: "livestock"
            referencedColumns: ["id"]
          },
        ]
      }
      livestock_species: {
        Row: {
          code: string
          created_at: string
          id: number
          name: string
          reproduction_types:
            | Database["public"]["Enums"]["reproduction_type_enum"]
            | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: number
          name: string
          reproduction_types?:
            | Database["public"]["Enums"]["reproduction_type_enum"]
            | null
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: number
          name?: string
          reproduction_types?:
            | Database["public"]["Enums"]["reproduction_type_enum"]
            | null
          updated_at?: string
        }
        Relationships: []
      }
      product_categories: {
        Row: {
          created_at: string
          id: number
          is_active: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: number
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          category_id: number
          created_at: string
          id: number
          is_active: boolean
          name: string
          selling_price: number
          sku: string | null
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id: number
          created_at?: string
          id?: number
          is_active?: boolean
          name: string
          selling_price?: number
          sku?: string | null
          unit: string
          updated_at?: string
        }
        Update: {
          category_id?: number
          created_at?: string
          id?: number
          is_active?: boolean
          name?: string
          selling_price?: number
          sku?: string | null
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_products_category"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "product_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_categories: {
        Row: {
          created_at: string
          id: number
          is_active: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: number
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      purchase_item: {
        Row: {
          id: number
          item_name: string
          purchase_id: number
          quantity: number
          subtotal: number
          unit: string
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          id?: number
          item_name: string
          purchase_id: number
          quantity?: number
          subtotal?: number
          unit: string
          unit_price?: number
        }
        Update: {
          id?: number
          item_name?: string
          purchase_id?: number
          quantity?: number
          subtotal?: number
          unit?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_purchase_item_purchase"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "purchases"
            referencedColumns: ["id"]
          },
        ]
      }
      purchases: {
        Row: {
          category_id: number
          created_at: string
          id: number
          notes: string | null
          purchase_date: string
          supplier: string
          total_amount: number
        }
        ComputedFields: never
        Insert: {
          category_id: number
          created_at?: string
          id?: number
          notes?: string | null
          purchase_date: string
          supplier: string
          total_amount?: number
        }
        Update: {
          category_id?: number
          created_at?: string
          id?: number
          notes?: string | null
          purchase_date?: string
          supplier?: string
          total_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_purchases_category"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "purchase_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_item: {
        Row: {
          id: number
          product_id: number
          quantity: number
          sale_id: number
          subtotal: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          id?: number
          product_id: number
          quantity?: number
          sale_id: number
          subtotal?: number
          unit_price?: number
        }
        Update: {
          id?: number
          product_id?: number
          quantity?: number
          sale_id?: number
          subtotal?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_sale_item_product"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_sale_item_sale"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_item_livestock: {
        Row: {
          id: number
          livestock_id: number
          sale_item_id: number
        }
        ComputedFields: never
        Insert: {
          id?: number
          livestock_id: number
          sale_item_id: number
        }
        Update: {
          id?: number
          livestock_id?: number
          sale_item_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_sale_item_livestock_livestock"
            columns: ["livestock_id"]
            isOneToOne: false
            referencedRelation: "livestock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_sale_item_livestock_sale_item"
            columns: ["sale_item_id"]
            isOneToOne: false
            referencedRelation: "sale_item"
            referencedColumns: ["id"]
          },
        ]
      }
      sales: {
        Row: {
          created_at: string
          customer_name: string | null
          customer_phone: string | null
          id: number
          invoice_number: string | null
          notes: string | null
          sale_date: string
          total_amount: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_name?: string | null
          customer_phone?: string | null
          id?: number
          invoice_number?: string | null
          notes?: string | null
          sale_date: string
          total_amount?: number
        }
        Update: {
          created_at?: string
          customer_name?: string | null
          customer_phone?: string | null
          id?: number
          invoice_number?: string | null
          notes?: string | null
          sale_date?: string
          total_amount?: number
        }
        Relationships: []
      }
      suppliers: {
        Row: {
          address: string | null
          created_at: string
          id: number
          is_active: boolean
          name: string
          notes: string | null
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          id?: number
          is_active?: boolean
          name: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          id?: number
          is_active?: boolean
          name?: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      users: {
        Row: {
          created_at: string
          email: string
          id: number
          is_active: boolean
          name: string
          password_hash: string
          role: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: number
          is_active?: boolean
          name: string
          password_hash: string
          role: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: number
          is_active?: boolean
          name?: string
          password_hash?: string
          role?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      import_feed_types: { Args: { rows: Json }; Returns: Json }
      import_livestock: { Args: { rows: Json }; Returns: Json }
      import_livestock_batches: { Args: { rows: Json }; Returns: Json }
      import_livestock_breeds: { Args: { rows: Json }; Returns: Json }
      import_livestock_species: { Args: { rows: Json }; Returns: Json }
      import_product_categories: { Args: { rows: Json }; Returns: Json }
      import_products: { Args: { rows: Json }; Returns: Json }
      import_purchase_categories: { Args: { rows: Json }; Returns: Json }
    }
    Enums: {
      reproduction_type_enum: "LAY_EGG" | "GIVE_BIRTH"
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
      reproduction_type_enum: ["LAY_EGG", "GIVE_BIRTH"],
    },
  },
} as const
