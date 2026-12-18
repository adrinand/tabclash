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

export interface GroupSummary {
  id: string
  name: string
  description: string
  role: GroupRole
}
