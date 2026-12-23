
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "claim_requests": {
                  Row: {
                    "combatant_id": string,"created_at": string,"id": string,"requester_id": string,"resolved_at": string | null,"room_id": string,"status": Database["public"]['Enums']["claim_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "combatant_id": string,"created_at"?: string,"id"?: string,"requester_id": string,"resolved_at"?: string | null,"room_id": string,"status"?: Database["public"]['Enums']["claim_status"]
                  }
                  Update: {
                    "combatant_id"?: string,"created_at"?: string,"id"?: string,"requester_id"?: string,"resolved_at"?: string | null,"room_id"?: string,"status"?: Database["public"]['Enums']["claim_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "claim_requests_combatant_id_fkey"
      columns: ["combatant_id"]
isOneToOne: false
      referencedRelation: "combatants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "claim_requests_room_id_fkey"
      columns: ["room_id"]
isOneToOne: false
      referencedRelation: "rooms"
      referencedColumns: ["id"]
    }
                  ]
                },"combatants": {
                  Row: {
                    "created_at": string,"hp": number | null,"id": string,"init_order": number | null,"initiative": number | null,"is_hidden": boolean,"kind": Database["public"]['Enums']["combatant_kind"],"max_hp": number | null,"modifier": number | null,"name": string,"owner_id": string | null,"room_id": string,"status": Database["public"]['Enums']["hp_status"],"temp_hp": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"hp"?: number | null,"id"?: string,"init_order"?: number | null,"initiative"?: number | null,"is_hidden"?: boolean,"kind": Database["public"]['Enums']["combatant_kind"],"max_hp"?: number | null,"modifier"?: number | null,"name": string,"owner_id"?: string | null,"room_id": string,"status"?: Database["public"]['Enums']["hp_status"],"temp_hp"?: number | null
                  }
                  Update: {
                    "created_at"?: string,"hp"?: number | null,"id"?: string,"init_order"?: number | null,"initiative"?: number | null,"is_hidden"?: boolean,"kind"?: Database["public"]['Enums']["combatant_kind"],"max_hp"?: number | null,"modifier"?: number | null,"name"?: string,"owner_id"?: string | null,"room_id"?: string,"status"?: Database["public"]['Enums']["hp_status"],"temp_hp"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "combatants_room_id_fkey"
      columns: ["room_id"]
isOneToOne: false
      referencedRelation: "rooms"
      referencedColumns: ["id"]
    }
                  ]
                },"enemy_secrets": {
                  Row: {
                    "combatant_id": string,"hp": number,"max_hp": number,"modifier": number,"room_id": string,"temp_hp": number
                  }
                  ComputedFields: never
                  Insert: {
                    "combatant_id": string,"hp": number,"max_hp": number,"modifier": number,"room_id": string,"temp_hp"?: number
                  }
                  Update: {
                    "combatant_id"?: string,"hp"?: number,"max_hp"?: number,"modifier"?: number,"room_id"?: string,"temp_hp"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "enemy_secrets_combatant_id_fkey"
      columns: ["combatant_id"]
isOneToOne: true
      referencedRelation: "combatants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enemy_secrets_room_id_fkey"
      columns: ["room_id"]
isOneToOne: false
      referencedRelation: "rooms"
      referencedColumns: ["id"]
    }
                  ]
                },"rolls": {
                  Row: {
                    "author_id": string,"combatant_id": string | null,"created_at": string,"die": Database["public"]['Enums']["die_kind"],"id": number,"is_initiative": boolean,"is_manual": boolean,"is_secret": boolean,"modifier": number,"result": number,"room_id": string,"total": number
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"combatant_id"?: string | null,"created_at"?: string,"die": Database["public"]['Enums']["die_kind"],"id"?: never,"is_initiative"?: boolean,"is_manual"?: boolean,"is_secret"?: boolean,"modifier"?: number,"result": number,"room_id": string,"total": number
                  }
                  Update: {
                    "author_id"?: string,"combatant_id"?: string | null,"created_at"?: string,"die"?: Database["public"]['Enums']["die_kind"],"id"?: never,"is_initiative"?: boolean,"is_manual"?: boolean,"is_secret"?: boolean,"modifier"?: number,"result"?: number,"room_id"?: string,"total"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "rolls_combatant_id_fkey"
      columns: ["combatant_id"]
isOneToOne: false
      referencedRelation: "combatants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "rolls_room_id_fkey"
      columns: ["room_id"]
isOneToOne: false
      referencedRelation: "rooms"
      referencedColumns: ["id"]
    }
                  ]
                },"rooms": {
                  Row: {
                    "code": string,"created_at": string,"current_combatant_id": string | null,"dm_id": string,"id": string,"name": string,"round": number,"status": Database["public"]['Enums']["room_status"],"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"current_combatant_id"?: string | null,"dm_id": string,"id"?: string,"name": string,"round"?: number,"status"?: Database["public"]['Enums']["room_status"],"version"?: number
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"current_combatant_id"?: string | null,"dm_id"?: string,"id"?: string,"name"?: string,"round"?: number,"status"?: Database["public"]['Enums']["room_status"],"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "rooms_current_fk"
      columns: ["current_combatant_id"]
isOneToOne: false
      referencedRelation: "combatants"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "add_combatants":
{ Args: { "p_count": number,"p_hidden"?: boolean,"p_kind": Database["public"]['Enums']["combatant_kind"],"p_max_hp": number,"p_modifier": number,"p_name": string,"p_room": string }; Returns: {
              "created_at": string,
"hp": number | null,
"id": string,
"init_order": number | null,
"initiative": number | null,
"is_hidden": boolean,
"kind": Database["public"]['Enums']["combatant_kind"],
"max_hp": number | null,
"modifier": number | null,
"name": string,
"owner_id": string | null,
"room_id": string,
"status": Database["public"]['Enums']["hp_status"],
"temp_hp": number | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "combatants"
        isOneToOne: false
        isSetofReturn: true
      } },
"apply_damage":
{ Args: { "p_amount": number,"p_combatant": string }; Returns: undefined
                           },
"close_room":
{ Args: { "p_room": string }; Returns: undefined
                           },
"create_room":
{ Args: { "p_name": string }; Returns: {
              "code": string,
"created_at": string,
"current_combatant_id": string | null,
"dm_id": string,
"id": string,
"name": string,
"round": number,
"status": Database["public"]['Enums']["room_status"],
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "rooms"
        isOneToOne: true
        isSetofReturn: false
      } },
"get_room_preview":
{ Args: { "p_code": string }; Returns: Json
                           },
"heal":
{ Args: { "p_amount": number,"p_combatant": string }; Returns: undefined
                           },
"join_room":
{ Args: { "p_code": string,"p_hp": number,"p_max_hp": number,"p_modifier"?: number,"p_name": string,"p_temp_hp"?: number }; Returns: {
              "created_at": string,
"hp": number | null,
"id": string,
"init_order": number | null,
"initiative": number | null,
"is_hidden": boolean,
"kind": Database["public"]['Enums']["combatant_kind"],
"max_hp": number | null,
"modifier": number | null,
"name": string,
"owner_id": string | null,
"room_id": string,
"status": Database["public"]['Enums']["hp_status"],
"temp_hp": number | null
            }
                          SetofOptions: {
        from: "*"
        to: "combatants"
        isOneToOne: true
        isSetofReturn: false
      } },
"leave_room":
{ Args: { "p_room": string }; Returns: undefined
                           },
"new_combat":
{ Args: { "p_room": string }; Returns: undefined
                           },
"next_turn":
{ Args: { "p_expected_combatant": string,"p_expected_round": number,"p_room": string }; Returns: boolean
                           },
"request_claim":
{ Args: { "p_combatant": string }; Returns: {
              "combatant_id": string,
"created_at": string,
"id": string,
"requester_id": string,
"resolved_at": string | null,
"room_id": string,
"status": Database["public"]['Enums']["claim_status"]
            }
                          SetofOptions: {
        from: "*"
        to: "claim_requests"
        isOneToOne: true
        isSetofReturn: false
      } },
"resolve_claim":
{ Args: { "p_approve": boolean,"p_claim": string }; Returns: undefined
                           },
"reveal_combatant":
{ Args: { "p_combatant": string }; Returns: undefined
                           },
"roll_dice":
{ Args: { "p_die": Database["public"]['Enums']["die_kind"],"p_modifier"?: number,"p_room": string,"p_secret"?: boolean }; Returns: {
              "author_id": string,
"combatant_id": string | null,
"created_at": string,
"die": Database["public"]['Enums']["die_kind"],
"id": number,
"is_initiative": boolean,
"is_manual": boolean,
"is_secret": boolean,
"modifier": number,
"result": number,
"room_id": string,
"total": number
            }
                          SetofOptions: {
        from: "*"
        to: "rolls"
        isOneToOne: true
        isSetofReturn: false
      } },
"roll_initiative":
{ Args: { "p_combatant": string,"p_manual"?: number }; Returns: number
                           },
"set_initiative_order":
{ Args: { "p_order": (string)[],"p_room": string }; Returns: undefined
                           },
"set_temp_hp":
{ Args: { "p_combatant": string,"p_value": number }; Returns: undefined
                           },
"start_combat":
{ Args: { "p_room": string }; Returns: undefined
                           }
          }
          Enums: {
            "claim_status": "pending"|"approved"|"rejected","combatant_kind": "player"|"ally"|"enemy","die_kind": "d4"|"d6"|"d8"|"d10"|"d12"|"d20"|"d100","hp_status": "ileso"|"herido"|"malherido"|"casi_muerto"|"caido"|"inconsciente","room_status": "lobby"|"initiative"|"combat"|"closed"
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
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "claim_status": ["pending", "approved", "rejected"],"combatant_kind": ["player", "ally", "enemy"],"die_kind": ["d4", "d6", "d8", "d10", "d12", "d20", "d100"],"hp_status": ["ileso", "herido", "malherido", "casi_muerto", "caido", "inconsciente"],"room_status": ["lobby", "initiative", "combat", "closed"]
          }
        }
} as const
