import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError } from '../api/client'
import { getGroup } from '../api/groups'
import {
  confirmMatch,
  disputeMatch,
  editMatch,
  getMatch,
  joinMatch,
  matchStreamPath,
  resolveMatch,
  submitMatchResult,
  type EditMatchInput,
  type SubmitResultInput,
} from '../api/matches'
import { isLiveMatchState } from '../api/stream'
import type {
  CompactEvent,
  CompactParticipant,
  GroupDetail,
  HeadToHeadSnippet,
  MatchDetail as MatchDetailData,
  MatchEvent,
  MatchParticipant,
  MatchSide,
  MatchSnapshot,
} from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { EditMatchForm } from '../components/EditMatchForm'
import { InvitePanel } from '../components/InvitePanel'
import {
  FORMAT_LABELS,
  FriendlyBadge,
  MatchStateBadge,
  SPORT_LABELS,
} from '../components/MatchList'
import { PullToRefresh } from '../components/PullToRefresh'
import { ResultForm } from '../components/ResultForm'
import { useMatchStream } from '../hooks/useMatchStream'
import { Icon, SportIcon } from '../components/icons'

type State =
  | { status: 'loading' }
  | { status: 'loaded'; match: MatchDetailData }
  | { status: 'error'; message: string }

function participantName(
  participants: MatchParticipant[],
  actorID: string | null,
): string {
  if (!actorID) return 'System'
  return participants.find((item) => item.user_id === actorID)?.name ?? 'Player'
}

function eventSummary(event: MatchEvent, match: MatchDetailData): string {
  const actor = participantName(match.participants, event.actor_id)
  const side =
    typeof event.data?.side === 'string'
      ? event.data.side
      : event.actor_id
        ? match.participants.find((item) => item.user_id === event.actor_id)
            ?.side
        : null

  switch (event.type) {
    case 'created':
      return event.data?.friendly === true
        ? `${actor} created a friendly match`
        : `${actor} created the match`
    case 'joined':
      return side ? `${actor} joined Team ${side}` : `${actor} joined the match`
    case 'submitted':
      return `${actor} submitted the result`
    case 'confirmed':
      return `${actor} confirmed the result`
    case 'disputed':
      return `${actor} disputed the result`
    case 'resolved': {
      const resolution =
        typeof event.data?.resolution === 'string'
          ? event.data.resolution
          : null
      return resolution
        ? `${actor} resolved the dispute as ${resolution}`
        : `${actor} resolved the dispute`
    }
    case 'edited':
      return `${actor} edited the result`
    case 'auto_validated':
      return 'The result was automatically validated'
    case 'expired':
      return 'The match expired'
    default:
      return `${actor}: ${event.type}`
  }
}

function matchErrorMessage(caught: unknown): string {
  if (caught instanceof ApiError && caught.status === 404) {
    return "This match doesn't exist, or you don't have access to it."
  }
  return caught instanceof Error ? caught.message : 'Could not load this match.'
}

function latestJoinedAt(events: CompactEvent[], userID: string): string | null {
  let latest: string | null = null
  let latestMs = -Infinity
  for (const event of events) {
    if (event.type !== 'joined' || event.actor_id !== userID) continue
    const ms = new Date(event.created_at).getTime()
    if (!Number.isNaN(ms) && ms > latestMs) {
      latestMs = ms
      latest = event.created_at
    }
  }
  return latest
}

function mergeParticipants(
  existing: MatchParticipant[],
  compact: CompactParticipant[],
  events: CompactEvent[],
): MatchParticipant[] {
  return compact.map((item) => {
    const previous = existing.find((player) => player.user_id === item.user_id)
    return {
      user_id: item.user_id,
      name: item.name,
      side: item.side,
      avatar: previous?.avatar ?? null,
      accepted_at:
        previous?.accepted_at ?? latestJoinedAt(events, item.user_id),
    }
  })
}

function mergeEvents(
  existing: MatchEvent[],
  compact: CompactEvent[],
): MatchEvent[] {
  const known = new Map(existing.map((event) => [event.id, event]))
  return compact.map((event) => ({
    id: event.id,
    type: event.type,
    actor_id: event.actor_id,
    created_at: event.created_at,
    data: known.get(event.id)?.data ?? {},
  }))
}

function latestJoinTimestamp(match: MatchDetailData): string {
  let latest = match.created_at
  let latestMs = new Date(match.created_at).getTime()
  if (Number.isNaN(latestMs)) latestMs = 0
  for (const participant of match.participants) {
    if (!participant.accepted_at) continue
    const ms = new Date(participant.accepted_at).getTime()
    if (!Number.isNaN(ms) && ms > latestMs) {
      latestMs = ms
      latest = participant.accepted_at
    }
  }
  return latest
}

function formatEventTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso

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
    return `Yesterday · ${time}`
  }

  return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })} · ${time}`
}

function YouChip() {
  return (
    <span className="inline-flex shrink-0 items-center rounded-full bg-brand px-1.5 py-0.5 text-[9.5px] leading-none font-black text-white">
      You
    </span>
  )
}

function MatchAvatar({ participant }: { participant: MatchParticipant }) {
  if (participant.avatar) {
    return (
      <img
        src={participant.avatar}
        alt=""
        className="h-[22px] w-[22px] shrink-0 rounded-full border-2 border-white object-cover"
      />
    )
  }
  return (
    <span
      aria-hidden="true"
      className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-brand-soft text-[9px] font-black text-brand-ink"
    >
      {participant.name.slice(0, 1).toUpperCase()}
    </span>
  )
}

function VersusBoxes({
  match,
  viewerId,
}: {
  match: MatchDetailData
  viewerId: string | null
}) {
  const sides: MatchSide[] = ['A', 'B']

  return (
    <section aria-label="Participants" className="flex items-center gap-1.5">
      {sides.map((side, index) => {
        const isA = side === 'A'
        const players = match.participants.filter(
          (participant) => participant.side === side,
        )
        const openCount = match.open_slots.filter(
          (slot) => slot === side,
        ).length

        return (
          <div key={side} className="contents">
            {index === 1 ? (
              <span className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full bg-ink font-display text-[10px] font-bold text-white">
                VS
              </span>
            ) : null}
            <div
              className={`flex min-w-0 flex-1 flex-col gap-1.5 rounded-[14px] border-[1.5px] bg-white p-[9px] ${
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
                <h2
                  className={`text-[11.5px] font-extrabold ${
                    isA ? 'text-brand-ink' : 'text-foos-ink'
                  }`}
                >
                  Team {side}
                </h2>
              </div>

              {players.map((participant) => (
                <div
                  key={participant.user_id}
                  className="flex min-w-0 items-center gap-1.5"
                >
                  <MatchAvatar participant={participant} />
                  <Link
                    to={`/profile/${participant.user_id}`}
                    className="flex min-w-0 items-center gap-1 truncate text-[11.5px] font-bold text-ink underline-offset-2 hover:underline"
                  >
                    <span className="truncate">{participant.name}</span>
                  </Link>
                  {participant.user_id === viewerId ? <YouChip /> : null}
                </div>
              ))}

              {Array.from({ length: openCount }).map((_, slotIndex) => (
                <div
                  key={`open-${side}-${slotIndex}`}
                  className={`rounded-[9px] border-[1.5px] border-dashed px-1.5 py-1 text-center text-[10px] font-extrabold ${
                    isA
                      ? 'border-brand-border bg-[#F7F6FF] text-brand-ink'
                      : 'border-foos-border bg-[#FFF9F2] text-foos-ink'
                  }`}
                >
                  + Open spot
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </section>
  )
}

function ScoreboardRows({
  match,
  viewerId,
}: {
  match: MatchDetailData
  viewerId: string | null
}) {
  const sides: MatchSide[] = ['A', 'B']
  const final = match.score?.final
  const winner: MatchSide | null =
    match.state === 'valid' &&
    typeof final?.[0] === 'number' &&
    typeof final?.[1] === 'number' &&
    final[0] !== final[1]
      ? final[0] > final[1]
        ? 'A'
        : 'B'
      : null

  return (
    <div className="overflow-hidden rounded-[14px] border-[1.5px] border-line bg-white">
      {sides.map((side, index) => {
        const isA = side === 'A'
        const players = match.participants.filter(
          (participant) => participant.side === side,
        )
        const isWinner = winner === side
        const hasYou =
          viewerId !== null &&
          players.some((participant) => participant.user_id === viewerId)
        const openCount = match.open_slots.filter(
          (slot) => slot === side,
        ).length
        const score = final?.[index]

        return (
          <div
            key={side}
            className={`flex items-center justify-between gap-2 px-2.5 py-2 ${
              index > 0 ? 'border-t border-line' : ''
            } ${isWinner ? 'bg-win-soft' : hasYou ? 'bg-[#FBFAFF]' : 'bg-white'}`}
          >
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              <span
                className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[7px] text-[11px] font-black ${
                  isWinner
                    ? 'bg-win text-white'
                    : isA
                      ? 'bg-brand-soft text-brand-ink'
                      : 'bg-foos-soft text-foos-ink'
                }`}
              >
                {side}
              </span>
              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                <div className="flex min-w-0 items-center gap-1 truncate text-[12.5px] font-bold text-ink">
                  {players.length === 0 ? (
                    <span className="font-bold text-faint">No players yet</span>
                  ) : (
                    players.map((participant, playerIndex) => (
                      <span
                        key={participant.user_id}
                        className="inline-flex min-w-0 items-center gap-1"
                      >
                        {playerIndex > 0 ? <span>&amp;</span> : null}
                        <Link
                          to={`/profile/${participant.user_id}`}
                          className="truncate underline-offset-2 hover:underline"
                        >
                          {participant.name}
                        </Link>
                      </span>
                    ))
                  )}
                </div>
                {hasYou ? <YouChip /> : null}
                {openCount > 0 ? (
                  <span className="shrink-0 rounded-full bg-foos-soft px-1.5 py-0.5 text-[10.5px] font-extrabold text-foos-ink">
                    +{openCount} open
                  </span>
                ) : null}
              </div>
            </div>

            {typeof score === 'number' ? (
              <div className="flex shrink-0 items-center gap-1.5">
                {isWinner ? (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gold-soft text-gold-deep">
                    <Icon name="trophySolid" size={14} />
                  </span>
                ) : null}
                <span
                  className={`text-right font-display leading-none font-bold tabular-nums ${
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
      })}
    </div>
  )
}

function GamesBreakdown({
  games,
  highlight,
}: {
  games: number[][]
  highlight: boolean
}) {
  if (games.length === 0) return null
  return (
    <ol aria-label="Games" className="flex gap-1.5">
      {games.map((game, index) => {
        const wonA = (game[0] ?? 0) > (game[1] ?? 0)
        return (
          <li
            key={index}
            className="flex-1 rounded-[11px] bg-sand px-1 py-1.5 text-center"
          >
            <span className="block text-[9.5px] font-extrabold text-muted">
              Game {index + 1}
            </span>
            <span className="mt-0.5 block font-display text-[15px] leading-none font-bold text-ink">
              <span
                className={
                  highlight ? (wonA ? 'text-win-ink' : 'text-faint') : ''
                }
              >
                {game[0]}
              </span>
              –
              <span
                className={
                  highlight ? (!wonA ? 'text-win-ink' : 'text-faint') : ''
                }
              >
                {game[1]}
              </span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function HeadToHeadCard({ snippet }: { snippet: HeadToHeadSnippet }) {
  const opponent = [...snippet.opponents].sort(
    (a, b) => b.meetings - a.meetings,
  )[0]
  if (!opponent) return null
  const record =
    opponent.wins === opponent.losses
      ? `tied ${opponent.wins}–${opponent.losses}`
      : opponent.wins > opponent.losses
        ? `you lead ${opponent.wins}–${opponent.losses}`
        : `you trail ${opponent.wins}–${opponent.losses}`
  return (
    <div className="flex items-start gap-2.5 rounded-2xl border-[1.5px] border-gold-border bg-[#FFFBEB] px-3 py-2.5">
      <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[11px] bg-white text-gold-deep">
        <Icon name="sword" size={18} />
      </span>
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="text-[12.5px] font-black text-ink">
          Rivalry with {opponent.name}: {record}
        </p>
        <p className="text-[11px] font-bold text-muted">
          {opponent.meetings} {opponent.meetings === 1 ? 'meeting' : 'meetings'}{' '}
          · {SPORT_LABELS[snippet.sport]} {FORMAT_LABELS[snippet.format]} ·
          private to you
        </p>
      </div>
    </div>
  )
}

export function MatchDetail() {
  const { id = '' } = useParams()
  return <MatchDetailView key={id} id={id} />
}

function MatchDetailView({ id }: { id: string }) {
  const { me, refresh } = useAuth()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [group, setGroup] = useState<GroupDetail | null>(null)
  const [groupID, setGroupID] = useState<string | null>(null)
  const revisionRef = useRef(0)
  const currentMatchRef = useRef<MatchDetailData | null>(null)
  const loadSeqRef = useRef(0)

  const [joiningSide, setJoiningSide] = useState<MatchSide | null>(null)
  const [joinError, setJoinError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [acting, setActing] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [disputeOpen, setDisputeOpen] = useState(false)
  const [disputeReason, setDisputeReason] = useState('')
  const [resolveConfirm, setResolveConfirm] = useState<
    'valid' | 'voided' | null
  >(null)
  const [refreshing, setRefreshing] = useState(false)

  const applyMatch = useCallback((match: MatchDetailData) => {
    revisionRef.current = match.revision
    currentMatchRef.current = match
    setState({ status: 'loaded', match })
    setGroupID(match.group_id)
  }, [])

  const patchMatch = useCallback((patch: Partial<MatchDetailData>) => {
    const current = currentMatchRef.current
    if (!current) return
    const next = { ...current, ...patch }
    currentMatchRef.current = next
    setState({ status: 'loaded', match: next })
  }, [])

  const refreshFull = useCallback(async (): Promise<MatchDetailData | null> => {
    const seq = ++loadSeqRef.current
    try {
      const match = await getMatch(id)
      if (seq === loadSeqRef.current) {
        applyMatch(match)
      }
      return match
    } catch (caught) {
      if (seq !== loadSeqRef.current) return null
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return null
      }
      setState({ status: 'error', message: matchErrorMessage(caught) })
      return null
    }
  }, [applyMatch, id, refresh])

  useEffect(() => {
    let active = true
    const seq = ++loadSeqRef.current

    getMatch(id).then(
      (match) => {
        if (active && seq === loadSeqRef.current) {
          applyMatch(match)
        }
      },
      (caught: unknown) => {
        if (!active || seq !== loadSeqRef.current) return
        if (caught instanceof ApiError && caught.status === 401) {
          void refresh()
          return
        }
        setState({ status: 'error', message: matchErrorMessage(caught) })
      },
    )

    return () => {
      active = false
      loadSeqRef.current += 1
    }
  }, [applyMatch, id, refresh])

  useEffect(() => {
    if (!groupID) return
    let active = true
    getGroup(groupID).then(
      (value) => {
        if (active) setGroup(value)
      },
      () => {
        // The match still renders if group metadata is unavailable.
      },
    )
    return () => {
      active = false
    }
  }, [groupID])

  const probeMatch = useCallback(async () => {
    try {
      const match = await getMatch(id)
      applyMatch(match)
      return isLiveMatchState(match.state)
        ? ('reconnect' as const)
        : ('stop' as const)
    } catch (caught) {
      if (caught instanceof ApiError) {
        if (caught.status === 401) {
          await refresh()
          return 'stop' as const
        }
        if (caught.status === 404 || caught.status === 403) {
          setState({ status: 'error', message: matchErrorMessage(caught) })
          return 'stop' as const
        }
      }
      return 'paused' as const
    }
  }, [applyMatch, id, refresh])

  const handleSnapshot = useCallback(
    (snapshot: MatchSnapshot) => {
      if (snapshot.match_id !== id) return
      if (snapshot.revision <= revisionRef.current) return
      const current = currentMatchRef.current
      if (!current) return

      if (snapshot.match === null) {
        applyMatch({
          ...current,
          state: snapshot.state,
          revision: snapshot.revision,
        })
        void refreshFull()
        return
      }

      const compact = snapshot.match
      const merged: MatchDetailData = {
        ...current,
        state: snapshot.state,
        revision: snapshot.revision,
        score: compact.score,
        submitted_by: compact.submitted_by,
        submitted_at: compact.submitted_at,
        participants: mergeParticipants(
          current.participants,
          compact.participants,
          compact.events,
        ),
        open_slots: compact.open_slots,
        has_open_dispute: compact.has_open_dispute,
        events: mergeEvents(current.events, compact.events),
        open_dispute: compact.has_open_dispute
          ? current.open_dispute?.status === 'open'
            ? current.open_dispute
            : null
          : null,
      }
      applyMatch(merged)

      const missingDisputeReason =
        compact.has_open_dispute &&
        (!current.open_dispute || current.open_dispute.status !== 'open')
      const needsTerminalDetail =
        snapshot.state === 'valid' || snapshot.state === 'voided'

      if (missingDisputeReason || needsTerminalDetail) {
        void refreshFull()
      }
    },
    [applyMatch, id, refreshFull],
  )

  const stream = useMatchStream(
    state.status === 'loaded' && isLiveMatchState(state.match.state)
      ? matchStreamPath(state.match.id)
      : null,
    { onSnapshot: handleSnapshot, probe: probeMatch },
  )

  async function handlePullRefresh() {
    setRefreshing(true)
    await refreshFull()
    setRefreshing(false)
  }

  if (state.status === 'loading') {
    return (
      <main className="mx-auto max-w-md px-4 py-8">
        <p role="status" className="text-sm font-semibold text-muted">
          Loading the match…
        </p>
      </main>
    )
  }

  if (state.status === 'error') {
    return (
      <main className="mx-auto flex max-w-md flex-col items-start gap-3 px-4 py-8">
        <p
          role="alert"
          className="w-full rounded-2xl border border-lose-border bg-lose-pale px-4 py-3 text-sm font-bold text-lose-ink"
        >
          {state.message}
        </p>
        <button
          type="button"
          onClick={() => {
            setState({ status: 'loading' })
            void refreshFull()
          }}
          className="rounded-xl bg-brand px-4 py-2 text-sm font-extrabold text-white shadow-[0_3px_0_#3730A3] transition enabled:hover:bg-brand-dark disabled:opacity-50"
        >
          Try again
        </button>
      </main>
    )
  }

  const { match } = state
  const isParticipant =
    me !== null &&
    match.participants.some((participant) => participant.user_id === me.id)
  const viewer = me
    ? match.participants.find((participant) => participant.user_id === me.id)
    : null
  const submitter = match.submitted_by
    ? match.participants.find(
        (participant) => participant.user_id === match.submitted_by,
      )
    : null
  const canConfirmOrDispute =
    isParticipant &&
    viewer != null &&
    submitter != null &&
    viewer.side !== submitter.side
  const isFull = match.open_slots.length === 0
  const sides: MatchSide[] = ['A', 'B']
  const joinableSides = sides.filter((side) => match.open_slots.includes(side))

  async function handleJoin(side: MatchSide) {
    setJoiningSide(side)
    setJoinError(null)
    try {
      const detail = await joinMatch(match.id, side)
      applyMatch(detail)
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return
      }
      if (caught instanceof ApiError && caught.status === 409) {
        setJoinError(
          'That team is full or the match is no longer open. Refreshing the match.',
        )
        await refreshFull()
      } else if (caught instanceof ApiError && caught.status === 404) {
        setJoinError("This match doesn't exist, or you're not a member.")
      } else {
        setJoinError(
          caught instanceof Error
            ? caught.message
            : 'Could not join the match. Try again.',
        )
      }
    } finally {
      setJoiningSide(null)
    }
  }

  async function handleSubmitResult(input: SubmitResultInput) {
    try {
      const response = await submitMatchResult(match.id, input)
      patchMatch({ state: response.match.state })
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return
      }
      if (caught instanceof ApiError && caught.status === 409) {
        if (caught.code !== 'match_too_short') {
          await refreshFull()
        }
      }
      throw caught
    }
  }

  async function handleConfirm() {
    setActing('confirm')
    setActionError(null)
    try {
      await confirmMatch(match.id)
      setConfirming(false)
      await refreshFull()
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return
      }
      if (caught instanceof ApiError && caught.status === 409) {
        setActionError(
          'This match changed before confirmation. Showing the latest state.',
        )
        setConfirming(false)
        await refreshFull()
      } else {
        setActionError(
          caught instanceof Error
            ? caught.message
            : 'Could not confirm the result. Try again.',
        )
      }
    } finally {
      setActing(null)
    }
  }

  async function handleDispute() {
    setActing('dispute')
    setActionError(null)
    try {
      const response = await disputeMatch(match.id, disputeReason)
      patchMatch({
        state: response.match.state,
        has_open_dispute: true,
        open_dispute: response.dispute,
      })
      setDisputeOpen(false)
      setDisputeReason('')
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return
      }
      if (caught instanceof ApiError && caught.status === 409) {
        setActionError(
          'This match changed before the dispute was recorded. Showing the latest state.',
        )
        setDisputeOpen(false)
        await refreshFull()
      } else {
        setActionError(
          caught instanceof Error
            ? caught.message
            : 'Could not dispute the result. Try again.',
        )
      }
    } finally {
      setActing(null)
    }
  }

  async function handleResolve(resolution: 'valid' | 'voided') {
    setActing('resolve')
    setActionError(null)
    try {
      await resolveMatch(match.id, resolution)
      setResolveConfirm(null)
      await refreshFull()
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return
      }
      if (caught instanceof ApiError && caught.status === 403) {
        setActionError(
          'You no longer have permission to resolve this match. Showing the latest state.',
        )
        setResolveConfirm(null)
        await refreshFull()
      } else if (caught instanceof ApiError && caught.status === 409) {
        setActionError(
          'This match changed before it could be resolved. Showing the latest state.',
        )
        setResolveConfirm(null)
        await refreshFull()
      } else {
        setActionError(
          caught instanceof Error
            ? caught.message
            : 'Could not resolve the dispute. Try again.',
        )
      }
    } finally {
      setActing(null)
    }
  }

  async function handleEditSave(input: EditMatchInput) {
    try {
      const updated = await editMatch(match.id, input)
      applyMatch(updated)
      setEditing(false)
      setActionError(null)
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        throw caught
      }
      if (caught instanceof ApiError && caught.status === 403) {
        setEditing(false)
        setActionError(
          'You no longer have permission to edit this match. Showing the latest state.',
        )
        await refreshFull()
        return
      }
      if (caught instanceof ApiError && caught.status === 409) {
        setEditing(false)
        setActionError(
          'This match changed before the edit was saved. Showing the latest state.',
        )
        await refreshFull()
      }
      throw caught
    }
  }

  const liveConnected =
    stream.status === 'connected' && isLiveMatchState(match.state)
  const eventDots: Record<string, string> = {
    created: 'bg-brand',
    joined: 'bg-tt',
    submitted: 'bg-gold-deep',
    confirmed: 'bg-win',
    disputed: 'bg-lose',
    resolved: 'bg-brand',
    edited: 'bg-violet-brand',
    auto_validated: 'bg-win',
    expired: 'bg-faint',
  }

  const viewerSide = viewer?.side ?? null
  const finalScore = match.score?.final
  const winnerSide: MatchSide | null =
    match.state === 'valid' &&
    typeof finalScore?.[0] === 'number' &&
    typeof finalScore?.[1] === 'number' &&
    finalScore[0] !== finalScore[1]
      ? finalScore[0] > finalScore[1]
        ? 'A'
        : 'B'
      : null
  const openSlotCount = match.open_slots.length
  const canJoinOpenMatch =
    match.state === 'open' && !isParticipant && joinableSides.length > 0
  const requiredSeconds = match.sport === 'foosball' ? 60 : 120

  return (
    <main className="mx-auto max-w-md px-4 py-3">
      <PullToRefresh onRefresh={handlePullRefresh} disabled={refreshing}>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to={`/groups/${match.group_id}`}
                className="inline-flex items-center gap-1 text-xs font-extrabold text-brand-ink"
              >
                <Icon name="arrowLeft" size={14} />
                Group
              </Link>
              <span
                aria-hidden="true"
                className="h-1 w-1 rounded-full bg-line-strong"
              />
              <Link
                to="/matches"
                className="text-xs font-extrabold text-muted transition-colors hover:text-ink"
              >
                Your matches
              </Link>
            </div>
            <div className="flex items-center gap-2">
              {liveConnected ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-win-soft px-2.5 py-1 text-[10.5px] leading-none font-extrabold text-win-ink">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-win" />
                  Live
                </span>
              ) : null}
            </div>
          </div>

          {stream.status === 'reconnecting' ? (
            <p
              role="status"
              className="rounded-xl bg-neutral-soft px-3 py-2 text-xs font-bold text-muted"
            >
              Reconnecting live updates…
            </p>
          ) : null}

          {stream.status === 'paused' ? (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-xl border border-gold-border bg-gold-soft px-3 py-2 text-xs font-bold text-gold-ink"
            >
              <span>Live updates paused.</span>
              <button
                type="button"
                onClick={stream.retry}
                className="rounded-xl border border-gold-border bg-white px-2 py-1 font-extrabold text-gold-ink transition enabled:hover:bg-gold-soft"
              >
                Retry
              </button>
            </div>
          ) : null}

          <header className="space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className={`flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl ${
                    match.sport === 'foosball'
                      ? 'bg-foos-soft text-foos-strong'
                      : 'bg-tt-soft text-tt-strong'
                  }`}
                >
                  <SportIcon sport={match.sport} size={24} />
                </span>
                <h1 className="font-display text-[20px] leading-[1.1] font-bold tracking-tight whitespace-nowrap text-ink">
                  {SPORT_LABELS[match.sport]} · {FORMAT_LABELS[match.format]}
                </h1>
              </div>
              <div className="flex shrink-0 items-center justify-end gap-1.5">
                <MatchStateBadge state={match.state} />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pl-[47px]">
              <p className="text-[11.5px] font-bold text-muted">
                Best of {match.best_of}
                {group ? ` · ${group.name}` : ''}
              </p>
              {match.friendly ? <FriendlyBadge /> : null}
            </div>
          </header>

          {match.state === 'pending' && match.score ? (
            <div className="flex items-center gap-1.5 rounded-[11px] border-[1.5px] border-gold-border bg-[#FFFBEB] px-2.5 py-2">
              <Icon name="clock" size={14} className="shrink-0 text-gold-ink" />
              <span className="text-[11.5px] font-extrabold text-gold-ink">
                Submitted score · auto-validates in 24h if undisputed
              </span>
            </div>
          ) : null}

          {match.state === 'open' ||
          (match.state === 'expired' && !match.score) ? (
            <VersusBoxes match={match} viewerId={me?.id ?? null} />
          ) : null}

          {match.state !== 'valid' && match.score ? (
            <ScoreboardRows match={match} viewerId={me?.id ?? null} />
          ) : null}

          {match.state !== 'valid' &&
          match.score?.games &&
          match.score.games.length > 0 ? (
            <GamesBreakdown games={match.score.games} highlight={false} />
          ) : null}

          {canJoinOpenMatch ? (
            <section
              aria-labelledby="join-match-heading"
              className="space-y-3 rounded-[18px] border-2 border-brand-border bg-[#FCFBFF] p-4"
            >
              <div className="space-y-1">
                <h2
                  id="join-match-heading"
                  aria-label="Join this match"
                  className="font-display text-[18px] font-semibold text-ink"
                >
                  Fancy a game?
                </h2>
                <p className="text-xs font-semibold text-muted">
                  Pick a side to join — joining is instant acceptance.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {joinableSides.map((side) => (
                  <button
                    key={side}
                    type="button"
                    disabled={joiningSide !== null}
                    onClick={() => void handleJoin(side)}
                    className={`h-11 flex-1 rounded-xl px-3 text-[13.5px] font-extrabold text-white transition disabled:opacity-50 ${
                      side === 'A'
                        ? 'bg-brand shadow-[0_3px_0_#3730A3] enabled:hover:bg-brand-dark'
                        : 'bg-coral shadow-[0_3px_0_#C83716] enabled:hover:bg-coral-dark'
                    } enabled:active:translate-y-0.5 enabled:active:shadow-none`}
                  >
                    {joiningSide === side ? 'Joining…' : `Join Team ${side}`}
                  </button>
                ))}
              </div>
              {match.friendly ? (
                <p className="text-[10.5px] font-bold text-muted">
                  Friendly match · counts for XP &amp; streaks, not group
                  ratings
                </p>
              ) : null}
              {joinError ? (
                <p
                  role="alert"
                  className="rounded-xl border border-lose-border bg-lose-pale px-3 py-2 text-sm font-bold text-lose-ink"
                >
                  {joinError}
                </p>
              ) : null}
            </section>
          ) : null}

          {match.state === 'open' && isParticipant && isFull ? (
            <ResultForm
              key={match.id}
              sport={match.sport}
              bestOf={match.best_of}
              latestJoinAt={latestJoinTimestamp(match)}
              onSubmit={handleSubmitResult}
            />
          ) : null}

          {match.state === 'open' && !isFull && isParticipant ? (
            <section
              aria-labelledby="waiting-heading"
              className="space-y-1.5 rounded-2xl border-[1.5px] border-gold-border bg-[#FFFBEB] px-3.5 py-3"
            >
              <h2
                id="waiting-heading"
                className="flex items-center gap-1.5 font-display text-[15px] font-semibold text-gold-ink"
              >
                <Icon name="clock" size={15} className="shrink-0" />
                Waiting for {openSlotCount} more{' '}
                {openSlotCount === 1 ? 'player' : 'players'}
              </h2>
              <p className="text-[11.5px] font-bold text-muted">
                A result can be submitted once every slot is filled (and{' '}
                {requiredSeconds}s after the last player joins).
              </p>
            </section>
          ) : null}

          {match.state === 'open' && isFull && !isParticipant ? (
            <p className="rounded-2xl border-[1.5px] border-line bg-white px-4 py-3 text-sm font-semibold text-muted">
              This match is full.
            </p>
          ) : null}

          {match.state === 'pending' ? (
            <section
              aria-labelledby="pending-heading"
              className="space-y-3 rounded-[18px] border-[1.5px] border-gold-border bg-[#FFFDF5] p-4"
            >
              <div className="space-y-1">
                <p className="text-[11px] font-extrabold tracking-wide text-gold-ink uppercase">
                  Pending verification
                </p>
                <h2
                  id="pending-heading"
                  className="font-display text-[17px] font-semibold text-gold-ink"
                >
                  {match.score
                    ? `Does ${match.score.final[0]}–${match.score.final[1]} look right?`
                    : 'Does the score look right?'}
                </h2>
                <p className="text-xs font-semibold text-muted">
                  Result submitted. An opposing player can confirm or dispute
                  it; it auto-validates after 24 hours if undisputed.
                </p>
              </div>

              {actionError ? (
                <p
                  role="alert"
                  className="rounded-xl border border-lose-border bg-lose-pale px-3 py-2 text-sm font-bold text-lose-ink"
                >
                  {actionError}
                </p>
              ) : null}

              {canConfirmOrDispute ? (
                <div className="space-y-3">
                  {!confirming ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={acting !== null}
                        onClick={() => setConfirming(true)}
                        className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-win px-3 text-sm font-extrabold text-white shadow-[0_3px_0_#065F46] transition enabled:hover:bg-win-ink enabled:active:translate-y-0.5 enabled:active:shadow-none disabled:opacity-50"
                      >
                        <Icon name="check" size={16} />
                        Confirm result
                      </button>
                      <button
                        type="button"
                        disabled={acting !== null}
                        onClick={() => {
                          setDisputeOpen(true)
                          setConfirming(false)
                        }}
                        className="h-11 flex-1 rounded-xl border-[1.5px] border-lose-border bg-white px-3 text-sm font-extrabold text-lose-ink transition enabled:hover:bg-lose-pale disabled:opacity-50"
                      >
                        Dispute result
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2 rounded-xl border border-line bg-white p-3">
                      <p className="text-sm font-semibold text-ink">
                        Confirm this result? Confirmed results are final and
                        can&apos;t be edited later.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={acting !== null}
                          onClick={() => void handleConfirm()}
                          className="rounded-xl bg-win px-3 py-2 text-sm font-extrabold text-white shadow-[0_2px_0_#065F46] transition enabled:hover:bg-win-ink disabled:opacity-50"
                        >
                          {acting === 'confirm'
                            ? 'Confirming…'
                            : 'Yes, confirm result'}
                        </button>
                        <button
                          type="button"
                          disabled={acting !== null}
                          onClick={() => setConfirming(false)}
                          className="rounded-xl border-[1.5px] border-line-strong bg-white px-3 py-2 text-sm font-extrabold text-ink transition enabled:hover:bg-sand disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {disputeOpen ? (
                    <div className="space-y-2 rounded-xl border border-lose-border bg-white p-3">
                      <label
                        htmlFor="dispute-reason"
                        className="block text-xs font-extrabold text-ink"
                      >
                        Reason (optional)
                      </label>
                      <textarea
                        id="dispute-reason"
                        value={disputeReason}
                        maxLength={500}
                        rows={3}
                        disabled={acting !== null}
                        onChange={(event) =>
                          setDisputeReason(event.target.value)
                        }
                        className="w-full rounded-xl border-[1.5px] border-line-strong bg-[#FFFDF8] px-3 py-2 text-sm font-semibold text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                      />
                      <p className="text-xs font-bold text-muted">
                        {disputeReason.length}/500
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={acting !== null}
                          onClick={() => void handleDispute()}
                          className="rounded-xl bg-lose px-3 py-2 text-sm font-extrabold text-white shadow-[0_2px_0_#9F1239] transition enabled:hover:bg-lose-ink disabled:opacity-50"
                        >
                          {acting === 'dispute'
                            ? 'Submitting…'
                            : 'Submit dispute'}
                        </button>
                        <button
                          type="button"
                          disabled={acting !== null}
                          onClick={() => {
                            setDisputeOpen(false)
                            setDisputeReason('')
                          }}
                          className="rounded-xl border-[1.5px] border-line-strong bg-white px-3 py-2 text-sm font-extrabold text-ink transition enabled:hover:bg-sand disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : null}
                  <p className="flex items-center justify-center gap-1 text-[10.5px] font-extrabold text-gold-ink">
                    <Icon
                      name="sparkles"
                      size={12}
                      className="text-gold-deep"
                    />
                    Explicit confirmation earns +2 XP
                  </p>
                </div>
              ) : isParticipant ? (
                <p className="text-sm font-semibold text-gold-ink">
                  Waiting for an opposing player to confirm or dispute the
                  result.
                </p>
              ) : null}
            </section>
          ) : null}

          {match.state === 'disputed' ? (
            <section
              aria-labelledby="disputed-heading"
              className="space-y-2.5 rounded-[18px] border-[1.5px] border-lose-border bg-[#FFF6F6] p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="disputed-heading"
                  className="flex items-center gap-1.5 font-display text-[16px] font-semibold text-lose-ink"
                >
                  <Icon name="flag" size={15} />
                  Disputed result
                </h2>
                <span className="text-[10.5px] font-extrabold text-lose-ink">
                  Auto-validation off
                </span>
              </div>

              {match.open_dispute ? (
                <>
                  <p className="rounded-xl border-l-4 border-lose bg-white px-3 py-2.5 text-[12.5px] leading-snug font-bold text-ink">
                    {match.open_dispute.reason
                      ? match.open_dispute.reason
                      : 'No reason was given.'}
                  </p>
                  <p className="text-[11px] font-bold text-muted">
                    Opened by{' '}
                    {participantName(
                      match.participants,
                      match.open_dispute.opened_by,
                    )}{' '}
                    ·{' '}
                    <time dateTime={match.open_dispute.created_at}>
                      {formatEventTime(match.open_dispute.created_at)}
                    </time>
                  </p>
                </>
              ) : (
                <p className="text-sm font-semibold text-lose-ink">
                  A player disputed this result.
                </p>
              )}

              {actionError ? (
                <p
                  role="alert"
                  className="rounded-xl border border-lose-border bg-white px-3 py-2 text-sm font-bold text-lose-ink"
                >
                  {actionError}
                </p>
              ) : null}

              {!match.can_resolve ? (
                <p className="rounded-xl bg-lose-soft px-2.5 py-2 text-[11.5px] font-extrabold text-lose-ink">
                  Waiting for a group admin to resolve. Ratings &amp; XP
                  aren&apos;t affected while disputed.
                </p>
              ) : null}
            </section>
          ) : null}

          {match.state === 'disputed' && match.can_resolve ? (
            <section
              aria-labelledby="resolve-dispute-heading"
              className="space-y-3 rounded-[18px] border-[1.5px] border-line bg-white p-4 shadow-[0_2px_0_rgba(30,27,75,0.03)]"
            >
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="resolve-dispute-heading"
                  className="font-display text-[18px] font-semibold text-ink"
                >
                  Resolve dispute
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 text-[10.5px] leading-none font-extrabold text-brand-ink">
                  <Icon name="shield" size={11} />
                  Admin
                </span>
              </div>
              <p className="flex items-start gap-1.5 rounded-xl bg-brand-soft px-2.5 py-2 text-[11px] font-extrabold text-brand-ink">
                <Icon
                  name="checkCircle"
                  size={13}
                  className="mt-0.5 shrink-0"
                />
                You can resolve this because you didn&apos;t play in it.
              </p>

              {resolveConfirm ? (
                <div className="space-y-2 rounded-xl border border-line bg-sand p-3">
                  <p className="text-sm font-semibold text-ink">
                    {resolveConfirm === 'valid'
                      ? 'Resolve this dispute as valid? Valid results are final and can’t be changed later.'
                      : 'Void this result? Voided results are final and won’t count for ratings or XP.'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={acting !== null}
                      onClick={() => void handleResolve(resolveConfirm)}
                      className="rounded-xl bg-brand px-3 py-2 text-sm font-extrabold text-white shadow-[0_2px_0_#3730A3] transition enabled:hover:bg-brand-dark disabled:opacity-50"
                    >
                      {acting === 'resolve'
                        ? 'Resolving…'
                        : resolveConfirm === 'valid'
                          ? 'Yes, resolve as valid'
                          : 'Yes, void result'}
                    </button>
                    <button
                      type="button"
                      disabled={acting !== null}
                      onClick={() => setResolveConfirm(null)}
                      className="rounded-xl border-[1.5px] border-line-strong bg-white px-3 py-2 text-sm font-extrabold text-ink transition enabled:hover:bg-sand disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={acting !== null}
                    onClick={() => setResolveConfirm('valid')}
                    className="h-[42px] flex-1 rounded-xl bg-win px-3 text-[12.5px] font-extrabold text-white shadow-[0_3px_0_#065F46] transition enabled:hover:bg-win-ink enabled:active:translate-y-0.5 enabled:active:shadow-none disabled:opacity-50"
                  >
                    Resolve valid
                  </button>
                  <button
                    type="button"
                    disabled={acting !== null}
                    onClick={() => setResolveConfirm('voided')}
                    className="h-[42px] flex-1 rounded-xl border-[1.5px] border-lose-border bg-white px-3 text-[12.5px] font-extrabold text-lose-ink transition enabled:hover:bg-lose-pale disabled:opacity-50"
                  >
                    Resolve voided
                  </button>
                </div>
              )}
              <p className="text-[11px] leading-snug font-bold text-muted">
                <b>Valid</b> agrees the score (counts for rating &amp; XP) ·{' '}
                <b>Voided</b> discards it (never counts). Both are permanent.
              </p>
            </section>
          ) : null}

          {match.state === 'valid' ? (
            <section
              aria-labelledby="valid-result-heading"
              className="overflow-hidden rounded-[22px] border-2 border-win-border bg-white"
            >
              <div className="flex items-center justify-between gap-2 bg-win px-3.5 py-3">
                <div className="flex min-w-0 items-center gap-2">
                  <Icon
                    name="trophySolid"
                    size={22}
                    className="shrink-0 text-gold"
                  />
                  <h2
                    id="valid-result-heading"
                    className="font-display text-[20px] leading-tight font-bold text-white"
                  >
                    {winnerSide ? `Team ${winnerSide} won!` : 'Match validated'}
                  </h2>
                </div>
                {viewerSide ? (
                  <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-black text-win-ink">
                    {viewerSide === winnerSide ? 'You won' : 'You lost'}
                  </span>
                ) : null}
              </div>
              <div className="space-y-2.5 p-3">
                <ScoreboardRows match={match} viewerId={me?.id ?? null} />
                {match.score?.games && match.score.games.length > 0 ? (
                  <GamesBreakdown games={match.score.games} highlight />
                ) : null}
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <span className="flex items-center gap-1 text-[11px] font-extrabold text-muted">
                    <Icon name="lock" size={12} />
                    Agreed &amp; final · rated
                  </span>
                  <span className="sr-only">
                    This result is final and agreed.
                  </span>
                </div>
              </div>
            </section>
          ) : null}

          {match.state === 'voided' ? (
            <p className="rounded-[18px] border-[1.5px] border-line bg-neutral-soft px-4 py-3 text-sm font-semibold text-muted">
              This result was voided and doesn’t count for ratings or XP.
            </p>
          ) : null}

          {match.state === 'expired' ? (
            <p className="rounded-[18px] border-[1.5px] border-line bg-neutral-soft px-4 py-3 text-sm font-semibold text-muted">
              This match expired before a result was submitted.
            </p>
          ) : null}

          {match.head_to_head &&
          (match.state === 'pending' || match.state === 'valid') ? (
            <HeadToHeadCard snippet={match.head_to_head} />
          ) : null}

          {match.can_edit &&
          (match.state === 'pending' || match.state === 'disputed') ? (
            editing ? (
              <EditMatchForm
                match={match}
                onSave={handleEditSave}
                onCancel={() => setEditing(false)}
              />
            ) : (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border-[1.5px] border-line-strong bg-white px-4 py-2 text-sm font-extrabold text-ink shadow-[0_2px_0_#EAE2D3] transition enabled:hover:bg-sand"
              >
                <Icon name="edit" size={15} />
                Edit result
              </button>
            )
          ) : null}

          {match.state === 'open' && !isFull ? (
            <InvitePanel matchID={match.id} compact={canJoinOpenMatch} />
          ) : null}

          {!canJoinOpenMatch ? (
            <section
              aria-labelledby="timeline-heading"
              className="space-y-2.5 rounded-[18px] border-[1.5px] border-line bg-white p-[13px] shadow-[0_2px_0_rgba(30,27,75,0.03)]"
            >
              <h2
                id="timeline-heading"
                className="font-display text-[15px] font-semibold text-ink"
              >
                Timeline
              </h2>
              {match.events.length === 0 ? (
                <p className="text-sm font-semibold text-muted">
                  No activity yet.
                </p>
              ) : (
                <ol className="space-y-2.5">
                  {[...match.events].reverse().map((event) => (
                    <li key={event.id} className="flex items-start gap-2.5">
                      <span className="flex w-3 shrink-0 justify-center">
                        <span
                          className={`mt-1 h-[9px] w-[9px] rounded-full ${eventDots[event.type] ?? 'bg-brand'}`}
                        />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs leading-tight font-bold text-ink">
                          {eventSummary(event, match)}
                        </p>
                        <time
                          dateTime={event.created_at}
                          className="mt-0.5 block text-[10px] font-bold text-faint"
                        >
                          {formatEventTime(event.created_at)}
                        </time>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          ) : null}
        </div>
      </PullToRefresh>
    </main>
  )
}
