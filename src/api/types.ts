export type AuthProvider = 'google' | 'slack'

export type GeneralBoardStatus = 'eligible' | 'hidden' | 'banned'

export type Sport = 'foosball' | 'table_tennis'

export type MatchFormat = 'singles' | 'doubles'

export interface MeIdentity {
  provider: AuthProvider
}

export interface PlacementProgress {
  sport: Sport
  format: MatchFormat
  matches: number
  opponents: number
  matches_required: number
  opponents_required: number
  placed: boolean
}

export interface Me {
  id: string
  name: string
  email: string | null
  avatar: string | null
  identities: MeIdentity[]
  leaderboard_opt_in: boolean
  general_board_status: GeneralBoardStatus
  is_platform_admin: boolean
  placement: PlacementProgress[]
}

export type GroupRole = 'owner' | 'admin' | 'member'

export type InvitePolicy = 'admins' | 'members'

export type MatchCreationPolicy = 'members' | 'participants_only'

export type BestOf = 'any' | number

export interface SportSettings {
  enabled: boolean
  best_of: BestOf
}

export interface GroupSettings {
  sports: Record<Sport, SportSettings>
  match_creation: MatchCreationPolicy
  invite_policy: InvitePolicy
}

export interface GroupInvite {
  active: boolean
  token: string
}

export interface Group {
  id: string
  name: string
  description: string
  role: GroupRole
  settings: GroupSettings
}

export interface GroupDetail extends Group {
  invite: GroupInvite | null
}

export interface GroupMember {
  user_id: string
  name: string
  avatar: string | null
  role: GroupRole
  joined_at: string
}

export interface GroupSummary {
  id: string
  name: string
  description: string
  role: GroupRole
}
