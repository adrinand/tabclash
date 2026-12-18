export type AuthProvider = 'google' | 'slack'

export type GeneralBoardStatus = 'eligible' | 'hidden' | 'banned'

export interface MeIdentity {
  provider: AuthProvider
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
}

export type GroupRole = 'owner' | 'admin' | 'member'

export interface GroupSummary {
  id: string
  name: string
  description: string
  role: GroupRole
}
