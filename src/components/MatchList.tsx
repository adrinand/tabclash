import { Link } from 'react-router'
import type { Match, MatchFormat, MatchState, Sport } from '../api/types'

export const SPORT_LABELS: Record<Sport, string> = {
  foosball: 'Foosball',
  table_tennis: 'Table tennis',
}

export const FORMAT_LABELS: Record<MatchFormat, string> = {
  singles: 'Singles',
  doubles: 'Doubles',
}

export const MATCH_STATE_LABELS: Record<MatchState, string> = {
  open: 'Open',
  expired: 'Expired',
  pending: 'Pending',
  valid: 'Valid',
  disputed: 'Disputed',
  voided: 'Voided',
}

export const MATCH_STATE_ORDER: MatchState[] = [
  'open',
  'pending',
  'disputed',
  'valid',
  'expired',
  'voided',
]

export const MATCH_STATE_CLASSES: Record<MatchState, string> = {
  open: 'bg-emerald-50 text-emerald-800',
  pending: 'bg-amber-50 text-amber-800',
  disputed: 'bg-red-50 text-red-700',
  valid: 'bg-sky-50 text-sky-800',
  expired: 'bg-slate-100 text-slate-600',
  voided: 'bg-slate-100 text-slate-600',
}

export function MatchStateBadge({ state }: { state: MatchState }) {
  return (
    <span
      className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${MATCH_STATE_CLASSES[state]}`}
    >
      {MATCH_STATE_LABELS[state]}
    </span>
  )
}

export function FriendlyBadge() {
  return (
    <span className="shrink-0 rounded-full bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-700">
      Friendly
    </span>
  )
}

export function matchFormatLabel(
  match: Pick<Match, 'sport' | 'format' | 'best_of'>,
) {
  const bestOf = match.best_of > 1 ? ` · Best of ${match.best_of}` : ''
  return `${SPORT_LABELS[match.sport]} · ${FORMAT_LABELS[match.format]}${bestOf}`
}

export interface QuickJoinProps {
  viewerId: string | null
  joiningMatchId: string | null
  quickJoinError: { matchId: string; message: string } | null
  onQuickJoin: (match: Match) => void
}

function canQuickJoin(match: Match, viewerId: string | null): boolean {
  if (!viewerId || match.state !== 'open' || match.open_slots.length === 0) {
    return false
  }
  return !match.participants.some((player) => player.user_id === viewerId)
}

export function MatchCard({
  match,
  quickJoin,
}: {
  match: Match
  quickJoin?: QuickJoinProps
}) {
  const names = match.participants.map((participant) => participant.name)
  const openSlotCount = match.open_slots.length
  const showJoin = quickJoin ? canQuickJoin(match, quickJoin.viewerId) : false
  const joining = quickJoin?.joiningMatchId === match.id

  return (
    <div className="rounded-lg border border-slate-200 bg-white transition-colors hover:border-slate-300">
      <Link
        to={`/matches/${match.id}`}
        className="block space-y-2 px-4 py-3 transition-colors hover:bg-slate-50"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-900">
              {matchFormatLabel(match)}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              {match.friendly ? <FriendlyBadge /> : null}
            </div>
          </div>
          <MatchStateBadge state={match.state} />
        </div>

        {names.length > 0 ? (
          <p className="truncate text-sm text-slate-600">{names.join(', ')}</p>
        ) : null}

        {openSlotCount > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {match.open_slots.map((side, index) => (
              <span
                key={`${side}-${index}`}
                className="rounded-full border border-dashed border-slate-300 px-2 py-0.5 text-xs text-slate-600"
              >
                Team {side} open
              </span>
            ))}
          </div>
        ) : null}
      </Link>

      {showJoin && quickJoin ? (
        <div className="space-y-2 border-t border-slate-100 px-4 py-2.5">
          <button
            type="button"
            disabled={quickJoin.joiningMatchId !== null}
            onClick={() => quickJoin.onQuickJoin(match)}
            className="w-full rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white transition-colors enabled:hover:bg-slate-800 disabled:opacity-50"
          >
            {joining ? 'Joining…' : 'Join match'}
          </button>
          {quickJoin.quickJoinError?.matchId === match.id ? (
            <p role="alert" className="text-xs text-red-600">
              {quickJoin.quickJoinError.message}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

export function MatchList({
  matches,
  emptyMessage = 'No matches yet.',
  quickJoin,
}: {
  matches: Match[]
  emptyMessage?: string
  quickJoin?: QuickJoinProps
}) {
  if (matches.length === 0) {
    return <p className="text-sm text-slate-500">{emptyMessage}</p>
  }

  return (
    <div className="space-y-6">
      {MATCH_STATE_ORDER.map((state) => {
        const stateMatches = matches.filter((match) => match.state === state)

        if (stateMatches.length === 0) {
          return null
        }

        const headingId = `matches-${state}-heading`

        return (
          <section
            key={state}
            aria-labelledby={headingId}
            className="space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id={headingId}
                className="text-sm font-semibold text-slate-900"
              >
                {MATCH_STATE_LABELS[state]}
              </h2>
              <span className="text-xs text-slate-500">
                {stateMatches.length}
              </span>
            </div>
            <ul className="space-y-2">
              {stateMatches.map((match) => (
                <li key={match.id}>
                  <MatchCard match={match} quickJoin={quickJoin} />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
