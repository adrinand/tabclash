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

export type MatchCreationPolicy = 'members' | 'admins'

export type MatchState =
  'open' | 'expired' | 'pending' | 'valid' | 'disputed' | 'voided'

export type MatchSide = 'A' | 'B'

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

export interface MatchScore {
  final: number[]
  games?: number[][]
}

export interface MatchParticipant {
  user_id: string
  name: string
  avatar: string | null
  side: MatchSide
  accepted_at: string | null
}

export interface Match {
  id: string
  group_id: string | null
  created_by: string
  sport: Sport
  format: MatchFormat
  state: MatchState
  best_of: number
  score: MatchScore | null
  general_excluded: boolean
  created_at: string
  submitted_at: string | null
  valid_at: string | null
  participants: MatchParticipant[]
  open_slots: MatchSide[]
}

export interface MatchShare {
  token: string
  url: string
}

export interface MatchEvent {
  id: string
  type: string
  actor_id: string | null
  data: Record<string, unknown>
  created_at: string
}

export interface MatchDetail extends Match {
  share: MatchShare
  events: MatchEvent[]
}

export interface MatchPage {
  matches: Match[]
  next_cursor: string | null
}

export type MatchUpdateStatus = 'score_submitted'

export interface MatchUpdate {
  match_id: string
  state: MatchState
  status?: MatchUpdateStatus
}

export interface MatchShareResponse {
  token: string
  url: string
  open_slots: MatchSide[]
}

export interface MatchPreviewParticipant {
  user_id: string
  name: string
  avatar: string | null
  side: MatchSide
}

export interface MatchPreviewGroup {
  id: string
  name: string
}

export interface MatchPreview {
  sport: Sport
  format: MatchFormat
  best_of: number
  state: MatchState
  group: MatchPreviewGroup | null
  participants: MatchPreviewParticipant[]
  open_slots: MatchSide[]
}

export interface MatchResultPreview {
  scope: 'group' | 'general'
  rating_before: number
  rating_after: number
  delta: number
  leaderboard_position: number | null
  weight: number
  weight_reason?: string | null
}

export interface MatchResultResponse {
  match: {
    id: string
    state: MatchState
  }
  preview: MatchResultPreview | null
}
