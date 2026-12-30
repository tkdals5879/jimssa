
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "api_usage": {
                  Row: {
                    "bucket": string,"updated_at": string,"used": number
                  }
                  ComputedFields: never
                  Insert: {
                    "bucket": string,"updated_at"?: string,"used"?: number
                  }
                  Update: {
                    "bucket"?: string,"updated_at"?: string,"used"?: number
                  }
                  Relationships: [
                    
                  ]
                },"day_settings": {
                  Row: {
                    "day_index": number,"start_min": number,"trip_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "day_index": number,"start_min": number,"trip_id": string
                  }
                  Update: {
                    "day_index"?: number,"start_min"?: number,"trip_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "day_settings_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"expense_shares": {
                  Row: {
                    "expense_id": string,"member_id": string,"trip_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "expense_id": string,"member_id": string,"trip_id": string
                  }
                  Update: {
                    "expense_id"?: string,"member_id"?: string,"trip_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "expense_shares_expense_id_trip_id_fkey"
      columns: ["expense_id","trip_id"]
isOneToOne: false
      referencedRelation: "expenses"
      referencedColumns: ["id","trip_id"]
    },{
      foreignKeyName: "expense_shares_member_id_trip_id_fkey"
      columns: ["member_id","trip_id"]
isOneToOne: false
      referencedRelation: "trip_members"
      referencedColumns: ["id","trip_id"]
    }
                  ]
                },"expenses": {
                  Row: {
                    "amount": number,"category": string,"created_at": string,"currency": string,"day_index": number | null,"estimated": boolean,"fx_date": string | null,"fx_manual": boolean,"fx_rate": number,"id": string,"krw_amount": number,"leg_id": string | null,"leg_state": string,"original_amount": number | null,"payer_id": string | null,"spent_on": string,"title": string,"trip_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"category": string,"created_at"?: string,"currency": string,"day_index"?: number | null,"estimated"?: boolean,"fx_date"?: string | null,"fx_manual"?: boolean,"fx_rate": number,"id"?: string,"krw_amount": number,"leg_id"?: string | null,"leg_state"?: string,"original_amount"?: number | null,"payer_id"?: string | null,"spent_on": string,"title": string,"trip_id": string
                  }
                  Update: {
                    "amount"?: number,"category"?: string,"created_at"?: string,"currency"?: string,"day_index"?: number | null,"estimated"?: boolean,"fx_date"?: string | null,"fx_manual"?: boolean,"fx_rate"?: number,"id"?: string,"krw_amount"?: number,"leg_id"?: string | null,"leg_state"?: string,"original_amount"?: number | null,"payer_id"?: string | null,"spent_on"?: string,"title"?: string,"trip_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "expenses_leg_id_fkey"
      columns: ["leg_id"]
isOneToOne: false
      referencedRelation: "legs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_payer_id_trip_id_fkey"
      columns: ["payer_id","trip_id"]
isOneToOne: false
      referencedRelation: "trip_members"
      referencedColumns: ["id","trip_id"]
    },{
      foreignKeyName: "expenses_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"fx_rates": {
                  Row: {
                    "currency": string,"krw_rate": number,"rate_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "currency": string,"krw_rate": number,"rate_date": string
                  }
                  Update: {
                    "currency"?: string,"krw_rate"?: number,"rate_date"?: string
                  }
                  Relationships: [
                    
                  ]
                },"google_cache": {
                  Row: {
                    "body": NonNullable<Json>,"expires_at": string,"key": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": NonNullable<Json>,"expires_at": string,"key": string
                  }
                  Update: {
                    "body"?: NonNullable<Json>,"expires_at"?: string,"key"?: string
                  }
                  Relationships: [
                    
                  ]
                },"legs": {
                  Row: {
                    "day_index": number,"distance_m": number | null,"duration_min": number,"fare_amount": number | null,"fare_currency": string | null,"fare_source": string,"from_ref": string,"id": string,"mode": string,"path": string | null,"path_at": string | null,"source": string,"steps": Json | null,"to_ref": string,"transfers": number | null,"trip_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "day_index": number,"distance_m"?: number | null,"duration_min": number,"fare_amount"?: number | null,"fare_currency"?: string | null,"fare_source"?: string,"from_ref": string,"id"?: string,"mode": string,"path"?: string | null,"path_at"?: string | null,"source": string,"steps"?: Json | null,"to_ref": string,"transfers"?: number | null,"trip_id": string,"updated_at"?: string
                  }
                  Update: {
                    "day_index"?: number,"distance_m"?: number | null,"duration_min"?: number,"fare_amount"?: number | null,"fare_currency"?: string | null,"fare_source"?: string,"from_ref"?: string,"id"?: string,"mode"?: string,"path"?: string | null,"path_at"?: string | null,"source"?: string,"steps"?: Json | null,"to_ref"?: string,"transfers"?: number | null,"trip_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "legs_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"lodgings": {
                  Row: {
                    "address": string | null,"check_in": string,"check_out": string,"coords_at": string | null,"created_at": string,"id": string,"lat": number | null,"lng": number | null,"place_id": string | null,"title": string,"trip_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"check_in": string,"check_out": string,"coords_at"?: string | null,"created_at"?: string,"id"?: string,"lat"?: number | null,"lng"?: number | null,"place_id"?: string | null,"title": string,"trip_id": string
                  }
                  Update: {
                    "address"?: string | null,"check_in"?: string,"check_out"?: string,"coords_at"?: string | null,"created_at"?: string,"id"?: string,"lat"?: number | null,"lng"?: number | null,"place_id"?: string | null,"title"?: string,"trip_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lodgings_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"pack_categories": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"owner_member_id": string,"trip_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"owner_member_id": string,"trip_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"owner_member_id"?: string,"trip_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pack_categories_owner_member_id_trip_id_fkey"
      columns: ["owner_member_id","trip_id"]
isOneToOne: false
      referencedRelation: "trip_members"
      referencedColumns: ["id","trip_id"]
    },{
      foreignKeyName: "pack_categories_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"pack_items": {
                  Row: {
                    "assignee_id": string | null,"category": string,"checked": boolean,"created_at": string,"custom_category_id": string | null,"id": string,"name": string,"owner_member_id": string,"scope": string,"trip_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assignee_id"?: string | null,"category": string,"checked"?: boolean,"created_at"?: string,"custom_category_id"?: string | null,"id"?: string,"name": string,"owner_member_id": string,"scope": string,"trip_id": string
                  }
                  Update: {
                    "assignee_id"?: string | null,"category"?: string,"checked"?: boolean,"created_at"?: string,"custom_category_id"?: string | null,"id"?: string,"name"?: string,"owner_member_id"?: string,"scope"?: string,"trip_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pack_items_assignee_id_trip_id_fkey"
      columns: ["assignee_id","trip_id"]
isOneToOne: false
      referencedRelation: "trip_members"
      referencedColumns: ["id","trip_id"]
    },{
      foreignKeyName: "pack_items_custom_category_id_trip_id_fkey"
      columns: ["custom_category_id","trip_id"]
isOneToOne: false
      referencedRelation: "pack_categories"
      referencedColumns: ["id","trip_id"]
    },{
      foreignKeyName: "pack_items_owner_member_id_trip_id_fkey"
      columns: ["owner_member_id","trip_id"]
isOneToOne: false
      referencedRelation: "trip_members"
      referencedColumns: ["id","trip_id"]
    },{
      foreignKeyName: "pack_items_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string,"id": string,"provider": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name": string,"id": string,"provider"?: string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"id"?: string,"provider"?: string
                  }
                  Relationships: [
                    
                  ]
                },"share_links": {
                  Row: {
                    "created_at": string,"token": string,"trip_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"token": string,"trip_id": string
                  }
                  Update: {
                    "created_at"?: string,"token"?: string,"trip_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "share_links_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: true
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"stops": {
                  Row: {
                    "address": string | null,"category": string,"coords_at": string | null,"created_at": string,"day_index": number,"hours": Json | null,"hours_at": string | null,"id": string,"lat": number | null,"lng": number | null,"memo": string | null,"place_id": string | null,"position": number,"stay_min": number,"title": string,"trip_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"category"?: string,"coords_at"?: string | null,"created_at"?: string,"day_index": number,"hours"?: Json | null,"hours_at"?: string | null,"id"?: string,"lat"?: number | null,"lng"?: number | null,"memo"?: string | null,"place_id"?: string | null,"position": number,"stay_min"?: number,"title": string,"trip_id": string
                  }
                  Update: {
                    "address"?: string | null,"category"?: string,"coords_at"?: string | null,"created_at"?: string,"day_index"?: number,"hours"?: Json | null,"hours_at"?: string | null,"id"?: string,"lat"?: number | null,"lng"?: number | null,"memo"?: string | null,"place_id"?: string | null,"position"?: number,"stay_min"?: number,"title"?: string,"trip_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stops_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"trip_members": {
                  Row: {
                    "approved_at": string | null,"color": number,"display_name": string,"id": string,"provider": string,"requested_at": string,"role": string,"status": string,"trip_id": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "approved_at"?: string | null,"color"?: number,"display_name": string,"id"?: string,"provider"?: string,"requested_at"?: string,"role"?: string,"status"?: string,"trip_id": string,"user_id"?: string | null
                  }
                  Update: {
                    "approved_at"?: string | null,"color"?: number,"display_name"?: string,"id"?: string,"provider"?: string,"requested_at"?: string,"role"?: string,"status"?: string,"trip_id"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "trip_members_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trip_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"trips": {
                  Row: {
                    "airport_in": string,"airport_out": string,"arrival_buffer_min": number,"back_arrives_at": string,"back_departs_at": string,"back_flight_no": string | null,"created_at": string,"days_override": number | null,"departure_buffer_min": number,"home_back": string,"home_out": string,"id": string,"inflight_nights": (string)[],"money_display": string,"nights_override": number | null,"out_arrives_at": string,"out_departs_at": string,"out_flight_no": string | null,"owner_id": string,"party_size": number,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "airport_in": string,"airport_out": string,"arrival_buffer_min"?: number,"back_arrives_at": string,"back_departs_at": string,"back_flight_no"?: string | null,"created_at"?: string,"days_override"?: number | null,"departure_buffer_min"?: number,"home_back": string,"home_out": string,"id"?: string,"inflight_nights"?: (string)[],"money_display"?: string,"nights_override"?: number | null,"out_arrives_at": string,"out_departs_at": string,"out_flight_no"?: string | null,"owner_id": string,"party_size"?: number,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "airport_in"?: string,"airport_out"?: string,"arrival_buffer_min"?: number,"back_arrives_at"?: string,"back_departs_at"?: string,"back_flight_no"?: string | null,"created_at"?: string,"days_override"?: number | null,"departure_buffer_min"?: number,"home_back"?: string,"home_out"?: string,"id"?: string,"inflight_nights"?: (string)[],"money_display"?: string,"nights_override"?: number | null,"out_arrives_at"?: string,"out_departs_at"?: string,"out_flight_no"?: string | null,"owner_id"?: string,"party_size"?: number,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "trips_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "add_stop":
{ Args: { "p": Json,"p_day": number,"p_trip": string }; Returns: string
                           },
"approve_member":
{ Args: { "p_member": string }; Returns: undefined
                           },
"arrange_day":
{ Args: { "p_day": number,"p_ids": (string)[],"p_trip": string }; Returns: undefined
                           },
"consume_quota":
{ Args: { "p_daily": number,"p_monthly": number,"p_sku": string,"p_user": string,"p_user_daily": number }; Returns: boolean
                           },
"create_trip":
{ Args: { "p": Json }; Returns: string
                           },
"delete_my_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"get_shared_trip":
{ Args: { "p_token": string }; Returns: Json
                           },
"leave_trip":
{ Args: { "p_trip": string }; Returns: undefined
                           },
"my_pending_trips":
{ Args: Record<PropertyKey, never>; Returns: {
              "ends_on": string,"id": string,"owner_color": number,"owner_name": string,"starts_on": string,"title": string
            }[]
                           },
"refresh_expense_rate":
{ Args: { "p_date": string,"p_expense": string,"p_rate": number }; Returns: undefined
                           },
"remove_member":
{ Args: { "p_member": string }; Returns: undefined
                           },
"request_join":
{ Args: { "p_token": string }; Returns: Json
                           },
"rotate_share_link":
{ Args: { "p_trip": string }; Returns: string
                           },
"save_expense":
{ Args: { "p": Json,"p_id": string,"p_members": (string)[],"p_trip": string }; Returns: string
                           },
"set_leg":
{ Args: { "p": Json,"p_day": number,"p_trip": string }; Returns: string
                           },
"set_my_name":
{ Args: { "p_name": string }; Returns: undefined
                           },
"store_lodging_place":
{ Args: { "p_lat": number,"p_lng": number,"p_lodging": string }; Returns: undefined
                           },
"store_stop_place":
{ Args: { "p_hours": Json,"p_lat": number,"p_lng": number,"p_stop": string }; Returns: undefined
                           },
"update_schedule":
{ Args: { "p": Json,"p_trip": string }; Returns: undefined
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

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
