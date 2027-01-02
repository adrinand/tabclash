import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type {
  Match,
  MatchFormat,
  MatchParticipant,
  MatchSide,
  MatchState,
  Sport,
} from '../api/types'
import { Icon, SportIcon } from './icons'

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
  open: 'bg-brand-soft text-brand-ink',
  pending: 'bg-gold-soft text-gold-ink',
  disputed: 'bg-lose-soft text-lose-ink',
  valid: 'bg-sky-soft text-sky-ink',
  expired: 'bg-neutral-soft text-neutral-ink',
  voided: 'bg-neutral-soft text-neutral-ink',
}

const STATE_DOTS: Record<MatchState, string> = {
  open: 'bg-brand',
  pending: 'bg-gold-deep',
  disputed: 'bg-lose',
  valid: 'bg-sky-ink',
  expired: 'bg-faint',
  voided: 'bg-faint',
}

export function MatchStateBadge({ state }: { state: MatchState }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] leading-none font-extrabold ${MATCH_STATE_CLASSES[state]}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${STATE_DOTS[state]}`}
        aria-hidden="true"
      />
      {MATCH_STATE_LABELS[state]}
    </span>
  )
}

export function FriendlyBadge() {
  return (
    <span className="inline-flex shrink-0 items-center rounded-full bg-violet-soft px-2.5 py-1 text-[10.5px] leading-none font-extrabold text-violet-ink">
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

function shortFormatLabel(match: Pick<Match, 'sport' | 'format' | 'best_of'>) {
  const bestOf = match.best_of > 1 ? ` · BO${match.best_of}` : ''
  return `${SPORT_LABELS[match.sport]} · ${FORMAT_LABELS[match.format]}${bestOf}`
}

function formatWhen(match: Match): string {
  const iso = match.valid_at ?? match.submitted_at ?? match.created_at
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''

  const now = new Date()
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  const time = date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })

  if (sameDay) return `Today · ${time}`

  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate()
  ) {
    return 'Yesterday'
  }

  return date.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

function initials(name: string): string {
  return name.trim().slice(0, 1).toUpperCase() || '?'
}

function PlayerAvatar({ player }: { player: MatchParticipant }) {
  if (player.avatar) {
    return (
      <img
        src={player.avatar}
        alt=""
        className="h-6 w-6 shrink-0 rounded-full object-cover"
      />
    )
  }
  return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[10px] font-black text-brand-ink">
      {initials(player.name)}
    </span>
  )
}

function teamOf(match: Match, side: MatchSide): MatchParticipant[] {
  return match.participants.filter((participant) => participant.side === side)
}

function winnerOf(match: Match): MatchSide | null {
  if (match.state !== 'valid' || !match.score) return null
  const [a, b] = match.score.final
  if (typeof a !== 'number' || typeof b !== 'number' || a === b) return null
  return a > b ? 'A' : 'B'
}

export interface QuickJoinProps {
  viewerId: string | null
  joiningMatchId: string | null
  quickJoinError: { matchId: string; message: string } | null
  onQuickJoin: (match: Match) => void
}

function canQuickJoin(
  match: Match,
  viewerId: string | null,
  quickJoin?: QuickJoinProps,
): boolean {
  if (!quickJoin || !viewerId || match.state !== 'open') return false
  if (match.open_slots.length === 0) return false
  return !match.participants.some((player) => player.user_id === viewerId)
}

function SportTile({ sport }: { sport: Sport }) {
  const foosball = sport === 'foosball'
  return (
    <span
      className={`flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-xl ${
        foosball ? 'bg-foos-soft text-foos-strong' : 'bg-tt-soft text-tt-strong'
      }`}
    >
      <SportIcon sport={sport} size={21} />
    </span>
  )
}

function OpenLobby({
  match,
  viewerId,
}: {
  match: Match
  viewerId: string | null
}) {
  const sideBox = (side: MatchSide) => {
    const isA = side === 'A'
    const players = teamOf(match, side)
    const openCount = match.open_slots.filter((slot) => slot === side).length
    return (
      <div
        className={`flex min-w-0 flex-1 flex-col gap-1.5 rounded-xl border-[1.5px] bg-white p-2 ${
          isA ? 'border-brand-border' : 'border-foos-border'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <span
            className={`flex h-5 w-5 items-center justify-center rounded-md text-[11px] font-black ${
              isA
                ? 'bg-brand-soft text-brand-ink'
                : 'bg-foos-soft text-foos-ink'
            }`}
          >
            {side}
          </span>
          <span
            className={`text-[11.5px] font-extrabold ${
              isA ? 'text-brand-ink' : 'text-foos-ink'
            }`}
          >
            Team {side}
          </span>
        </div>
        {players.map((player) => (
          <div
            key={player.user_id}
            className="flex min-w-0 items-center gap-1.5"
          >
            <PlayerAvatar player={player} />
            <span className="flex min-w-0 items-center gap-1 truncate text-[11.5px] font-bold text-ink">
              {player.name}
              {player.user_id === viewerId ? (
                <span className="inline-flex items-center rounded-full bg-brand px-1.5 py-0.5 text-[9px] leading-none font-black text-white">
                  You
                </span>
              ) : null}
            </span>
          </div>
        ))}
        {Array.from({ length: openCount }).map((_, slotIndex) => (
          <div
            key={`open-${side}-${slotIndex}`}
            className={`rounded-xl border border-dashed py-1 text-center text-[10px] font-extrabold ${
              isA
                ? 'border-brand-border bg-[#F7F6FF] text-brand-ink'
                : 'border-foos-border bg-[#FFF9F2] text-foos-ink'
            }`}
          >
            + Open spot
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="flex items-center gap-1.5">
      {sideBox('A')}
      <span className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full bg-ink text-[10px] font-bold text-white">
        VS
      </span>
      {sideBox('B')}
    </div>
  )
}

function ScoreboardRows({
  match,
  viewerId,
}: {
  match: Match
  viewerId: string | null
}) {
  const winner = winnerOf(match)
  const [scoreA, scoreB] = match.score?.final ?? []
  const scoresVisible = match.state !== 'open' && match.state !== 'expired'

  const row = (side: MatchSide, score: number | undefined) => {
    const isWinner = winner === side
    const players = teamOf(match, side)
    const hasViewer =
      viewerId !== null && players.some((player) => player.user_id === viewerId)
    const nameText =
      players.length > 0
        ? players.map((player) => player.name).join(' & ')
        : 'No players yet'

    return (
      <div
        className={`flex items-center justify-between gap-2 px-2.5 py-2 ${
          isWinner ? 'bg-win-pale' : hasViewer ? 'bg-[#FBFAFF]' : 'bg-white'
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span
            className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md text-[11px] font-black ${
              isWinner
                ? 'bg-win text-white'
                : side === 'A'
                  ? 'bg-brand-soft text-brand-ink'
                  : 'bg-foos-soft text-foos-ink'
            }`}
          >
            {side}
          </span>
          <span
            className={`min-w-0 truncate text-[12.5px] ${
              players.length === 0
                ? 'font-bold text-faint italic'
                : isWinner || hasViewer
                  ? 'font-extrabold text-ink'
                  : winner
                    ? 'font-bold text-muted'
                    : 'font-bold text-ink'
            }`}
          >
            {nameText}
          </span>
          {hasViewer ? (
            <span className="inline-flex shrink-0 items-center rounded-full bg-brand px-1.5 py-0.5 text-[9.5px] leading-none font-black text-white">
              You
            </span>
          ) : null}
        </div>
        {scoresVisible && typeof score === 'number' ? (
          <div className="flex shrink-0 items-center gap-1.5">
            {isWinner ? (
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gold-soft text-gold-deep">
                <Icon name="trophySolid" size={14} />
              </span>
            ) : null}
            <span
              className={`min-w-5 text-right font-display font-bold leading-none ${
                isWinner
                  ? 'text-[23px] text-win-ink'
                  : winner
                    ? 'text-[19px] text-muted'
                    : 'text-[21px] text-ink'
              }`}
            >
              {score}
            </span>
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <div className="flex flex-col overflow-hidden rounded-[14px] border-[1.5px] border-line bg-white">
      {row('A', scoreA)}
      <div className="h-px bg-line" />
      {row('B', scoreB)}
    </div>
  )
}

function seriesCaption(match: Match): string {
  const games = match.score?.games
  if (games && games.length > 0) {
    return games.map((game) => `${game[0]}–${game[1]}`).join(' · ')
  }
  return `Best of ${match.best_of || 1}`
}

export interface MatchCardProps {
  match: Match
  quickJoin?: QuickJoinProps
  viewerId?: string | null
  personal?: boolean
  groupName?: string | null
}

export function MatchCard({
  match,
  quickJoin,
  viewerId,
  personal = false,
  groupName,
}: MatchCardProps) {
  const effectiveViewerId = quickJoin?.viewerId ?? viewerId ?? null
  const showJoin = canQuickJoin(match, effectiveViewerId, quickJoin)
  const joining = quickJoin?.joiningMatchId === match.id
  const winner = winnerOf(match)
  const viewerSide: MatchSide | null =
    effectiveViewerId !== null
      ? teamOf(match, 'A').some((p) => p.user_id === effectiveViewerId)
        ? 'A'
        : teamOf(match, 'B').some((p) => p.user_id === effectiveViewerId)
          ? 'B'
          : null
      : null

  let footerLeft: ReactNode = null
  if (match.state === 'valid' && winner) {
    if (personal && viewerSide) {
      const won = viewerSide === winner
      footerLeft = (
        <div className="flex items-center gap-1.5">
          <Icon name="trophySolid" size={14} className="text-gold-deep" />
          <span
            className={`text-[12.5px] font-black ${
              won ? 'text-win-ink' : 'text-lose-ink'
            }`}
          >
            {won ? 'You won' : 'You lost'}
          </span>{' '}
          <span className="text-[11.5px] font-extrabold text-muted">
            {won ? `with Team ${winner}` : `to Team ${winner}`}
          </span>
        </div>
      )
    } else {
      footerLeft = (
        <div className="flex items-center gap-1.5">
          <Icon name="trophySolid" size={14} className="text-gold-deep" />
          <span className="text-[12.5px] font-black text-win-ink">
            Team {winner} won
          </span>
        </div>
      )
    }
  }

  const muted = match.state === 'expired' || match.state === 'voided'
  const when = formatWhen(match)
  const subtitle = [groupName, when].filter(Boolean).join(' · ')

  let body: ReactNode
  if (match.state === 'open') {
    const joinable = canQuickJoin(match, effectiveViewerId, quickJoin)
    const isFull = match.open_slots.length === 0
    body = (
      <>
        <OpenLobby match={match} viewerId={effectiveViewerId} />
        {!showJoin ? (
          <div className="flex items-center gap-1.5 px-0.5 text-[11.5px] font-bold text-muted">
            <Icon name="clock" size={13} className="text-muted" />
            <span>
              {isFull
                ? viewerSide
                  ? 'Lobby full · ready for a result'
                  : 'Lobby full'
                : viewerSide
                  ? 'You’re in this lobby · waiting for players'
                  : joinable
                    ? 'Open lobby · fill slots to play'
                    : 'Open lobby · waiting for players'}
            </span>
          </div>
        ) : null}
      </>
    )
  } else if (match.state === 'pending' || match.state === 'disputed') {
    const pending = match.state === 'pending'
    body = (
      <>
        <div
          className={`flex items-center gap-1.5 rounded-[11px] border px-2.5 py-1.5 ${
            pending
              ? 'border-gold-border bg-[#FFFBEB] text-gold-ink'
              : 'border-lose-border bg-lose-pale text-lose-ink'
          }`}
        >
          <Icon name={pending ? 'clock' : 'x'} size={14} />
          <span className="text-[11px] font-extrabold">
            {pending
              ? 'Submitted score · awaiting confirmation'
              : 'Disputed · score on hold, not counting'}
          </span>
        </div>
        <ScoreboardRows match={match} viewerId={effectiveViewerId} />
      </>
    )
  } else if (muted) {
    body = (
      <>
        <ScoreboardRows match={match} viewerId={effectiveViewerId} />
        <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-muted">
          <Icon name="info" size={13} className="text-muted" />
          <span>
            {match.state === 'voided'
              ? 'Result voided — doesn’t count for ratings or XP'
              : 'Lobby expired before a score was submitted'}
          </span>
        </div>
      </>
    )
  } else {
    body = (
      <>
        <ScoreboardRows match={match} viewerId={effectiveViewerId} />
        {footerLeft ? (
          <div className="flex items-center justify-between gap-2 px-0.5">
            {footerLeft}
            <span className="text-[11px] font-bold text-muted">
              {seriesCaption(match)}
            </span>
          </div>
        ) : null}
      </>
    )
  }

  return (
    <div
      className={`flex flex-col gap-2.5 rounded-2xl border-[1.5px] border-line p-3.5 shadow-[0_2px_0_rgba(30,27,75,0.03)] transition-colors hover:border-line-strong ${
        muted ? 'bg-[#FCFBF8]' : 'bg-white'
      }`}
    >
      <Link to={`/matches/${match.id}`} className="flex flex-col gap-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <SportTile sport={match.sport} />
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate text-[13px] font-extrabold text-ink">
                {shortFormatLabel(match)}
              </span>
              {subtitle ? (
                <span className="truncate text-[11px] font-bold text-muted">
                  {subtitle}
                </span>
              ) : null}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {match.friendly ? <FriendlyBadge /> : null}
            <MatchStateBadge state={match.state} />
          </div>
        </div>
        {body}
      </Link>

      {showJoin && quickJoin ? (
        <div className="flex flex-col gap-2 border-t border-line pt-2.5">
          <button
            type="button"
            disabled={quickJoin.joiningMatchId !== null}
            onClick={() => quickJoin.onQuickJoin(match)}
            className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-brand px-3 text-[13px] font-extrabold text-white shadow-[0_3px_0_#3730A3] transition enabled:active:translate-y-0.5 enabled:active:shadow-none disabled:opacity-50"
          >
            <Icon name="plus" size={15} />
            {joining
              ? 'Joining…'
              : match.open_slots.length === 1
                ? `Join Team ${match.open_slots[0]}`
                : 'Join match'}
          </button>
          {quickJoin.quickJoinError?.matchId === match.id ? (
            <p role="alert" className="text-xs font-bold text-lose-ink">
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
  viewerId,
  personal = false,
  groupName,
  groupNames,
}: {
  matches: Match[]
  emptyMessage?: string
  quickJoin?: QuickJoinProps
  viewerId?: string | null
  personal?: boolean
  groupName?: string | null
  groupNames?: Record<string, string>
}) {
  if (matches.length === 0) {
    return <p className="text-sm font-bold text-muted">{emptyMessage}</p>
  }

  return (
    <div className="space-y-4">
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
            <div className="flex items-center gap-2">
              <h3
                id={headingId}
                className="flex items-center gap-1.5 text-[10.5px] font-extrabold tracking-[0.08em] text-muted uppercase"
              >
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATE_DOTS[state]}`}
                  aria-hidden="true"
                />
                {MATCH_STATE_LABELS[state]}
              </h3>
              <span className="rounded-full bg-neutral-soft px-1.5 py-0.5 text-[10px] leading-none font-extrabold tabular-nums text-neutral-ink">
                {stateMatches.length}
              </span>
              <span className="h-px flex-1 bg-line" aria-hidden="true" />
            </div>
            <ul className="space-y-2.5">
              {stateMatches.map((match) => (
                <li key={match.id}>
                  <MatchCard
                    match={match}
                    quickJoin={quickJoin}
                    viewerId={viewerId}
                    personal={personal}
                    groupName={groupNames?.[match.group_id] ?? groupName}
                  />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
