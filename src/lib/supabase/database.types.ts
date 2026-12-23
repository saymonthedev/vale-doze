
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "group_invites": {
                  Row: {
                    "code": string,"created_at": string,"created_by": string | null,"expires_at": string | null,"group_id": string,"id": string,"revoked_at": string | null,"uses": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"created_by"?: string | null,"expires_at"?: string | null,"group_id": string,"id"?: string,"revoked_at"?: string | null,"uses"?: number
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"created_by"?: string | null,"expires_at"?: string | null,"group_id"?: string,"id"?: string,"revoked_at"?: string | null,"uses"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_invites_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_invites_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"group_members": {
                  Row: {
                    "group_id": string,"joined_at": string,"left_at": string | null,"role": Database["public"]['Enums']["group_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "group_id": string,"joined_at"?: string,"left_at"?: string | null,"role"?: Database["public"]['Enums']["group_role"],"user_id": string
                  }
                  Update: {
                    "group_id"?: string,"joined_at"?: string,"left_at"?: string | null,"role"?: Database["public"]['Enums']["group_role"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_members_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"groups": {
                  Row: {
                    "avatar_path": string | null,"created_at": string,"created_by": string,"id": string,"members_can_create_matches": boolean,"name": string,"slug": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"created_at"?: string,"created_by": string,"id"?: string,"members_can_create_matches"?: boolean,"name": string,"slug": string,"updated_at"?: string
                  }
                  Update: {
                    "avatar_path"?: string | null,"created_at"?: string,"created_by"?: string,"id"?: string,"members_can_create_matches"?: boolean,"name"?: string,"slug"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "groups_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"match_events": {
                  Row: {
                    "actor_id": string | null,"created_at": string,"details": NonNullable<Json>,"group_id": string,"hand_number": number | null,"id": number,"match_id": string,"points": number | null,"score_a": number,"score_b": number,"seq": number,"side": Database["public"]['Enums']["team_side"] | null,"stake": number | null,"state_before": Json | null,"type": Database["public"]['Enums']["match_event_type"],"undoable": boolean,"undone_at": string | null,"undone_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"group_id": string,"hand_number"?: number | null,"id"?: never,"match_id": string,"points"?: number | null,"score_a": number,"score_b": number,"seq": number,"side"?: Database["public"]['Enums']["team_side"] | null,"stake"?: number | null,"state_before"?: Json | null,"type": Database["public"]['Enums']["match_event_type"],"undoable"?: boolean,"undone_at"?: string | null,"undone_by"?: string | null
                  }
                  Update: {
                    "actor_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"group_id"?: string,"hand_number"?: number | null,"id"?: never,"match_id"?: string,"points"?: number | null,"score_a"?: number,"score_b"?: number,"seq"?: number,"side"?: Database["public"]['Enums']["team_side"] | null,"stake"?: number | null,"state_before"?: Json | null,"type"?: Database["public"]['Enums']["match_event_type"],"undoable"?: boolean,"undone_at"?: string | null,"undone_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "match_events_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "match_events_match_id_group_id_fkey"
      columns: ["match_id","group_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id","group_id"]
    },{
      foreignKeyName: "match_events_match_id_group_id_fkey"
      columns: ["match_id","group_id"]
isOneToOne: false
      referencedRelation: "player_match_results"
      referencedColumns: ["match_id","group_id"]
    },{
      foreignKeyName: "match_events_undone_by_fkey"
      columns: ["undone_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"match_players": {
                  Row: {
                    "group_id": string,"match_id": string,"seat": number,"side": Database["public"]['Enums']["team_side"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "group_id": string,"match_id": string,"seat": number,"side": Database["public"]['Enums']["team_side"],"user_id": string
                  }
                  Update: {
                    "group_id"?: string,"match_id"?: string,"seat"?: number,"side"?: Database["public"]['Enums']["team_side"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "match_players_belong_to_group"
      columns: ["group_id","user_id"]
isOneToOne: false
      referencedRelation: "group_members"
      referencedColumns: ["group_id","user_id"]
    },{
      foreignKeyName: "match_players_match_id_group_id_fkey"
      columns: ["match_id","group_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id","group_id"]
    },{
      foreignKeyName: "match_players_match_id_group_id_fkey"
      columns: ["match_id","group_id"]
isOneToOne: false
      referencedRelation: "player_match_results"
      referencedColumns: ["match_id","group_id"]
    },{
      foreignKeyName: "match_players_match_id_side_fkey"
      columns: ["match_id","side"]
isOneToOne: false
      referencedRelation: "match_teams"
      referencedColumns: ["match_id","side"]
    },{
      foreignKeyName: "match_players_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"match_teams": {
                  Row: {
                    "duo_key": string,"group_id": string,"match_id": string,"side": Database["public"]['Enums']["team_side"]
                  }
                  ComputedFields: never
                  Insert: {
                    "duo_key": string,"group_id": string,"match_id": string,"side": Database["public"]['Enums']["team_side"]
                  }
                  Update: {
                    "duo_key"?: string,"group_id"?: string,"match_id"?: string,"side"?: Database["public"]['Enums']["team_side"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "match_teams_match_id_group_id_fkey"
      columns: ["match_id","group_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id","group_id"]
    },{
      foreignKeyName: "match_teams_match_id_group_id_fkey"
      columns: ["match_id","group_id"]
isOneToOne: false
      referencedRelation: "player_match_results"
      referencedColumns: ["match_id","group_id"]
    }
                  ]
                },"matches": {
                  Row: {
                    "cancelled_at": string | null,"client_token": string | null,"created_by": string,"eleven_accepted": boolean,"finished_at": string | null,"first_dealer": number,"group_id": string,"hand_kind": Database["public"]['Enums']["hand_kind"],"hand_number": number,"hand_stake": number,"hand_tricks": (string)[],"hands": (string)[],"id": string,"leader_id": string,"name": string | null,"number": number,"raise_by": Database["public"]['Enums']["team_side"] | null,"raise_right": Database["public"]['Enums']["team_side"] | null,"raise_to": number | null,"score_a": number,"score_b": number,"scorer_id": string,"started_at": string,"status": Database["public"]['Enums']["match_status"],"updated_at": string,"version": number,"winner": Database["public"]['Enums']["team_side"] | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cancelled_at"?: string | null,"client_token"?: string | null,"created_by": string,"eleven_accepted"?: boolean,"finished_at"?: string | null,"first_dealer"?: number,"group_id": string,"hand_kind"?: Database["public"]['Enums']["hand_kind"],"hand_number"?: number,"hand_stake"?: number,"hand_tricks"?: (string)[],"hands"?: (string)[],"id"?: string,"leader_id": string,"name"?: string | null,"number": number,"raise_by"?: Database["public"]['Enums']["team_side"] | null,"raise_right"?: Database["public"]['Enums']["team_side"] | null,"raise_to"?: number | null,"score_a"?: number,"score_b"?: number,"scorer_id": string,"started_at"?: string,"status"?: Database["public"]['Enums']["match_status"],"updated_at"?: string,"version"?: number,"winner"?: Database["public"]['Enums']["team_side"] | null
                  }
                  Update: {
                    "cancelled_at"?: string | null,"client_token"?: string | null,"created_by"?: string,"eleven_accepted"?: boolean,"finished_at"?: string | null,"first_dealer"?: number,"group_id"?: string,"hand_kind"?: Database["public"]['Enums']["hand_kind"],"hand_number"?: number,"hand_stake"?: number,"hand_tricks"?: (string)[],"hands"?: (string)[],"id"?: string,"leader_id"?: string,"name"?: string | null,"number"?: number,"raise_by"?: Database["public"]['Enums']["team_side"] | null,"raise_right"?: Database["public"]['Enums']["team_side"] | null,"raise_to"?: number | null,"score_a"?: number,"score_b"?: number,"scorer_id"?: string,"started_at"?: string,"status"?: Database["public"]['Enums']["match_status"],"updated_at"?: string,"version"?: number,"winner"?: Database["public"]['Enums']["team_side"] | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "matches_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_leader_id_fkey"
      columns: ["leader_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_scorer_id_fkey"
      columns: ["scorer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar": Json | null,"created_at": string,"display_name": string,"id": string,"tag": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar"?: Json | null,"created_at"?: string,"display_name": string,"id": string,"tag": string,"updated_at"?: string
                  }
                  Update: {
                    "avatar"?: Json | null,"created_at"?: string,"display_name"?: string,"id"?: string,"tag"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"user_presence": {
                  Row: {
                    "last_seen_at": string,"online": boolean,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "last_seen_at"?: string,"online"?: boolean,"user_id": string
                  }
                  Update: {
                    "last_seen_at"?: string,"online"?: boolean,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_presence_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "player_match_results": {
                  Row: {
                    "duo_key": string,"finished_at": string | null,"group_id": string,"match_id": string,"points_against": number | null,"points_for": number | null,"side": Database["public"]['Enums']["team_side"],"user_id": string,"won": boolean | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "match_players_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"player_statistics": {
                  Row: {
                    "group_id": string,"last_match_at": string | null,"losses": number,"matches": number,"points": number | null,"points_against": number | null,"user_id": string,"win_rate": number | null,"wins": number
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "match_players_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "begin_signup":
{ Args: { "p_ip_hash": string,"p_login": string }; Returns: string
                           },
"cancel_match":
{ Args: { "p_match_id": string,"p_reason"?: string }; Returns: Json
                           },
"claim_scoring":
{ Args: { "p_match_id": string }; Returns: Json
                           },
"correct_match":
{ Args: { "p_match_id": string,"p_mode": string,"p_reason": string,"p_score_a"?: number,"p_score_b"?: number }; Returns: Json
                           },
"create_group":
{ Args: { "p_name": string }; Returns: Json
                           },
"create_match":
{ Args: { "p_client_token"?: string,"p_dealer"?: number,"p_group_id": string,"p_name"?: string,"p_seats": (string)[] }; Returns: Json
                           },
"delete_group":
{ Args: { "p_group_id": string,"p_name": string }; Returns: undefined
                           },
"erase_history":
{ Args: { "p_group_id": string,"p_name": string }; Returns: number
                           },
"erase_matches":
{ Args: { "p_group_id": string,"p_match_ids": (string)[] }; Returns: number
                           },
"get_invite":
{ Args: { "p_code": string }; Returns: Json
                           },
"get_match":
{ Args: { "p_match_id": string }; Returns: Json
                           },
"go_offline":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"group_dashboard":
{ Args: { "p_duo"?: string,"p_from"?: string,"p_group_id": string,"p_last"?: number,"p_player"?: string,"p_to"?: string }; Returns: Json
                           },
"heartbeat":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"join_group":
{ Args: { "p_code": string }; Returns: Json
                           },
"leave_group":
{ Args: { "p_group_id": string,"p_new_leader"?: string }; Returns: undefined
                           },
"login_available":
{ Args: { "p_login": string }; Returns: boolean
                           },
"match_action":
{ Args: { "p_action": string,"p_hand"?: number,"p_match_id": string,"p_score_a"?: number,"p_score_b"?: number,"p_side"?: Database["public"]['Enums']["team_side"],"p_value"?: number,"p_version": number }; Returns: Json
                           },
"pass_scoring":
{ Args: { "p_match_id": string,"p_user_id": string }; Returns: Json
                           },
"player_profile":
{ Args: { "p_tag": string }; Returns: Json
                           },
"remove_member":
{ Args: { "p_group_id": string,"p_user_id": string }; Returns: undefined
                           },
"renew_invite":
{ Args: { "p_group_id": string,"p_valid_for_hours"?: number }; Returns: Json
                           },
"set_member_role":
{ Args: { "p_group_id": string,"p_role": Database["public"]['Enums']["group_role"],"p_user_id": string }; Returns: undefined
                           },
"tag_available":
{ Args: { "p_tag": string }; Returns: boolean
                           },
"update_group":
{ Args: { "p_avatar_path": string,"p_group_id": string,"p_members_can_create_matches"?: boolean,"p_name": string }; Returns: undefined
                           },
"update_profile":
{ Args: { "p_avatar": Json,"p_display_name": string,"p_tag": string }; Returns: Json
                           }
          }
          Enums: {
            "group_role": "owner"|"admin"|"member","hand_kind": "normal"|"eleven"|"iron","match_event_type": "match_started"|"hand_won"|"hand_fixed"|"hand_tied"|"trick_recorded"|"raise_called"|"raise_accepted"|"raise_declined"|"stake_set"|"eleven_played"|"eleven_folded"|"point_removed"|"score_set"|"dealer_set"|"undone"|"scorer_changed"|"match_finished"|"match_cancelled"|"admin_score_corrected"|"admin_reopened"|"admin_voided","match_status": "in_progress"|"finished"|"cancelled","team_side": "A"|"B"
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
            "group_role": ["owner", "admin", "member"],"hand_kind": ["normal", "eleven", "iron"],"match_event_type": ["match_started", "hand_won", "hand_fixed", "hand_tied", "trick_recorded", "raise_called", "raise_accepted", "raise_declined", "stake_set", "eleven_played", "eleven_folded", "point_removed", "score_set", "dealer_set", "undone", "scorer_changed", "match_finished", "match_cancelled", "admin_score_corrected", "admin_reopened", "admin_voided"],"match_status": ["in_progress", "finished", "cancelled"],"team_side": ["A", "B"]
          }
        }
} as const
