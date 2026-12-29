export type AuthProvider = 'google' | 'slack'

export type Sport = 'foosball' | 'table_tennis'

export type MatchFormat = 'singles' | 'doubles'

export interface MeIdentity {
  provider: AuthProvider
}

export interface Me {
  id: string
  name: string
  email: string | null
  avatar: string | null
  identities: MeIdentity[]
  timezone: string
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
  group_id: string
  created_by: string
  submitted_by: string | null
  sport: Sport
  format: MatchFormat
  state: MatchState
  best_of: number
  score: MatchScore | null
  friendly: boolean
  confirmed_by?: string | null
  confirmed_at?: string | null
  has_open_dispute: boolean
  revision: number
  created_at: string
  submitted_at: string | null
  valid_at: string | null
  participants: MatchParticipant[]
  open_slots: MatchSide[]
}

export interface MatchEvent {
  id: string
  type: string
  actor_id: string | null
  data?: Record<string, unknown>
  created_at: string
}

export interface MatchDispute {
  id: string
  match_id: string
  opened_by: string
  reason: string
  status: 'open' | 'resolved'
  resolution: 'valid' | 'voided' | null
  resolved_by: string | null
  resolved_at: string | null
  created_at: string
}

export interface RivalryOpponent {
  user_id: string
  name: string
  meetings: number
  wins: number
  losses: number
}

export interface HeadToHeadSnippet {
  group_id: string
  sport: Sport
  format: MatchFormat
  opponents: RivalryOpponent[]
}

export interface MatchDetail extends Match {
  events: MatchEvent[]
  open_dispute: MatchDispute | null
  head_to_head?: HeadToHeadSnippet | null
  can_resolve: boolean
  can_edit: boolean
}

export interface MatchPage {
  matches: Match[]
  next_cursor: string | null
}

export interface CompactParticipant {
  user_id: string
  name: string
  side: MatchSide
}

export interface CompactEvent {
  id: string
  type: string
  actor_id: string | null
  created_at: string
}

export interface CompactMatch {
  score: MatchScore | null
  submitted_by: string | null
  submitted_at: string | null
  participants: CompactParticipant[]
  open_slots: MatchSide[]
  has_open_dispute: boolean
  events: CompactEvent[]
}

export interface MatchSnapshot {
  match_id: string
  state: MatchState
  revision: number
  match: CompactMatch | null
}

export interface MatchResultResponse {
  match: {
    id: string
    state: MatchState
  }
  preview: null
}

export interface DisputeResponse {
  match: {
    id: string
    state: MatchState
  }
  dispute: MatchDispute
}

export interface LeaderboardEntry {
  rank: number
  user_id: string
  name: string
  avatar: string | null
  rating: number
  matches_played: number
  wins: number
  win_rate: number
  recent_form: string
}

export interface Leaderboard {
  group_id: string
  sport: Sport
  format: MatchFormat
  entries: LeaderboardEntry[]
}

export interface Rival {
  user_id: string
  name: string
  meetings: number
  wins: number
  losses: number
  last_played: string
}

export interface Nemesis {
  user_id: string
  name: string
  losses: number
  meetings: number
}

export interface Rivalries {
  group_id: string
  sport: Sport
  format: MatchFormat
  rivals: Rival[]
  nemesis: Nemesis | null
}

export interface XPGain {
  amount: number
  source_type: string
  source_key: string
  match_id?: string
  achievement_code?: string
  created_at: string
}

export interface XPProgress {
  total: number
  level: number
  level_floor: number
  next_level_at: number
  progress: number
  level_span: number
  recent: XPGain[]
}

export interface Achievement {
  code: string
  name: string
  description: string
  icon: string
  criteria_type: string
  threshold: number
  sort_order: number
  unlocked: boolean
  unlocked_at: string | null
  progress: number
}

export interface AchievementsResponse {
  achievements: Achievement[]
}

export interface Profile {
  user_id: string
  name: string
  avatar: string | null
  is_owner: boolean
  achievements: Achievement[]
}

export interface Streak {
  timezone: string
  week_start: string
  current_streak: number
  longest_streak: number
  current_week_has_match: boolean
  at_risk: boolean
}

export interface RatingDelta {
  group_id: string
  group_name: string
  sport: Sport
  format: MatchFormat
  delta: number
  matches: number
}

export interface AchievementUnlock {
  code: string
  name: string
  description: string
  icon: string
  unlocked_at: string
}

export interface BestWin {
  match_id: string
  group_id: string
  group_name: string
  sport: Sport
  format: MatchFormat
  rating_delta: number
  final: [number, number]
  opponents: string[]
  valid_at: string
}

export interface NemesisChange {
  group_id: string
  group_name: string
  sport: Sport
  format: MatchFormat
  before: Nemesis | null
  after: Nemesis | null
}

export interface Recap {
  week_start: string
  week_end: string
  starts_at: string
  ends_at: string
  timezone: string
  has_matches: boolean
  matches: number
  wins: number
  losses: number
  xp_earned: number
  rating_deltas: RatingDelta[]
  achievements: AchievementUnlock[]
  best_win: BestWin | null
  nemesis_changes: NemesisChange[]
}

export interface AppNotification {
  id: string
  type: string
  match_id: string | null
  data: Record<string, unknown>
  link: string
  created_at: string
  read_at: string | null
}

export interface NotificationList {
  notifications: AppNotification[]
  unread_count: number
}
