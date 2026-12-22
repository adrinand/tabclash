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

export function matchFormatLabel(
  match: Pick<Match, 'sport' | 'format' | 'best_of'>,
) {
  const bestOf = match.best_of > 1 ? ` · Best of ${match.best_of}` : ''
  return `${SPORT_LABELS[match.sport]} · ${FORMAT_LABELS[match.format]}${bestOf}`
}

export function MatchCard({ match }: { match: Match }) {
  const names = match.participants.map((participant) => participant.name)
  const openSlotCount = match.open_slots.length

  return (
    <Link
      to={`/matches/${match.id}`}
      className="block space-y-2 rounded-lg border border-slate-200 bg-white px-4 py-3 transition-colors hover:border-slate-300 hover:bg-slate-50"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-slate-900">
            {matchFormatLabel(match)}
          </p>
          <p className="text-xs text-slate-500">
            {match.group_id ? 'Group match' : 'General match'}
          </p>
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
  )
}

export function MatchList({
  matches,
  emptyMessage = 'No matches yet.',
}: {
  matches: Match[]
  emptyMessage?: string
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
                  <MatchCard match={match} />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
