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
import { RefreshButton } from '../components/RefreshButton'
import { ResultForm } from '../components/ResultForm'
import { useMatchStream } from '../hooks/useMatchStream'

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
        <p role="status" className="text-sm text-slate-500">
          Loading the match…
        </p>
      </main>
    )
  }

  if (state.status === 'error') {
    return (
      <main className="mx-auto flex max-w-md flex-col items-start gap-3 px-4 py-8">
        <p role="alert" className="text-sm text-red-600">
          {state.message}
        </p>
        <button
          type="button"
          onClick={() => {
            setState({ status: 'loading' })
            void refreshFull()
          }}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors enabled:hover:bg-slate-800 disabled:opacity-50"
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

  return (
    <main className="mx-auto max-w-md px-4 py-6">
      <PullToRefresh onRefresh={handlePullRefresh} disabled={refreshing}>
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <div className="flex flex-wrap items-center gap-4">
              <Link
                to={`/groups/${match.group_id}`}
                className="text-slate-600 underline transition-colors hover:text-slate-900"
              >
                Back to group
              </Link>
              <Link
                to="/matches"
                className="text-slate-600 underline transition-colors hover:text-slate-900"
              >
                Your matches
              </Link>
            </div>
            <RefreshButton
              onClick={() => void handlePullRefresh()}
              loading={refreshing}
            />
          </div>

          {stream.status === 'reconnecting' ? (
            <p
              role="status"
              className="rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600"
            >
              Reconnecting live updates…
            </p>
          ) : null}

          {stream.status === 'paused' ? (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900"
            >
              <span>Live updates paused.</span>
              <button
                type="button"
                onClick={stream.retry}
                className="rounded-lg border border-amber-300 px-2 py-1 font-medium text-amber-900 transition-colors enabled:hover:bg-amber-100"
              >
                Retry
              </button>
            </div>
          ) : null}

          <header className="space-y-2">
            <div className="flex items-start justify-between gap-3">
              <h1 className="text-xl font-semibold tracking-tight">
                {SPORT_LABELS[match.sport]} · {FORMAT_LABELS[match.format]}
              </h1>
              <div className="flex shrink-0 items-center gap-1.5">
                {match.friendly ? <FriendlyBadge /> : null}
                <MatchStateBadge state={match.state} />
              </div>
            </div>
            <p className="text-sm text-slate-600">
              Best of {match.best_of}
              {group ? ` · ${group.name}` : ''}
            </p>
          </header>

          {match.score ? (
            <section
              aria-labelledby="score-heading"
              className="space-y-2 rounded-lg border border-slate-200 bg-white p-4"
            >
              <h2
                id="score-heading"
                className="text-sm font-semibold text-slate-900"
              >
                Score
              </h2>
              <p className="text-2xl font-semibold tabular-nums text-slate-900">
                {match.score.final[0]}–{match.score.final[1]}
              </p>
              {match.score.games && match.score.games.length > 0 ? (
                <ol className="space-y-1 text-sm text-slate-600">
                  {match.score.games.map((game, index) => (
                    <li key={index}>
                      Game {index + 1}: {game[0]}–{game[1]}
                    </li>
                  ))}
                </ol>
              ) : null}
            </section>
          ) : null}

          <section aria-label="Participants" className="grid grid-cols-2 gap-3">
            {sides.map((side) => {
              const players = match.participants.filter(
                (participant) => participant.side === side,
              )
              const openCount = match.open_slots.filter(
                (slot) => slot === side,
              ).length

              return (
                <div
                  key={side}
                  className="space-y-2 rounded-lg border border-slate-200 bg-white p-3"
                >
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Team {side}
                  </h2>
                  <ul className="space-y-2">
                    {players.map((participant) => (
                      <li key={participant.user_id} className="text-sm">
                        <Link
                          to={`/profile/${participant.user_id}`}
                          className="text-slate-900 underline-offset-2 hover:underline"
                        >
                          {participant.name}
                        </Link>
                      </li>
                    ))}
                    {Array.from({ length: openCount }).map((_, index) => (
                      <li
                        key={`open-${side}-${index}`}
                        className="rounded-lg border border-dashed border-slate-300 px-2 py-1 text-xs text-slate-500"
                      >
                        Open slot
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </section>

          {match.state === 'open' &&
          !isParticipant &&
          joinableSides.length > 0 ? (
            <section
              aria-labelledby="join-match-heading"
              className="space-y-3 rounded-lg border border-slate-200 bg-white p-4"
            >
              <div className="space-y-1">
                <h2
                  id="join-match-heading"
                  className="text-sm font-semibold text-slate-900"
                >
                  Join this match
                </h2>
                <p className="text-xs text-slate-500">
                  Pick an open team to join.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {joinableSides.map((side) => (
                  <button
                    key={side}
                    type="button"
                    disabled={joiningSide !== null}
                    onClick={() => void handleJoin(side)}
                    className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white transition-colors enabled:hover:bg-slate-800 disabled:opacity-50"
                  >
                    {joiningSide === side ? 'Joining…' : `Join Team ${side}`}
                  </button>
                ))}
              </div>
              {joinError ? (
                <p role="alert" className="text-sm text-red-600">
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

          {match.state === 'open' && !isFull ? (
            <section
              aria-labelledby="waiting-heading"
              className="space-y-2 rounded-lg border border-slate-200 bg-white p-4"
            >
              <h2
                id="waiting-heading"
                className="text-sm font-semibold text-slate-900"
              >
                Waiting for players
              </h2>
              <p className="text-sm text-slate-600">
                {isParticipant
                  ? 'A result can be submitted once every slot is filled.'
                  : 'This match is waiting for players to fill the open slots.'}
              </p>
            </section>
          ) : null}

          {match.state === 'open' && isFull && !isParticipant ? (
            <p className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
              This match is full.
            </p>
          ) : null}

          {match.state === 'pending' ? (
            <section
              aria-labelledby="pending-heading"
              className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4"
            >
              <div className="space-y-1">
                <h2
                  id="pending-heading"
                  className="text-sm font-semibold text-amber-900"
                >
                  Pending verification
                </h2>
                <p className="text-sm text-amber-900">
                  Result submitted. An opposing player can confirm or dispute
                  it; it auto-validates after 24 hours if undisputed.
                </p>
              </div>

              {actionError ? (
                <p role="alert" className="text-sm text-red-600">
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
                        className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-medium text-white transition-colors enabled:hover:bg-emerald-800 disabled:opacity-50"
                      >
                        Confirm result
                      </button>
                      <button
                        type="button"
                        disabled={acting !== null}
                        onClick={() => {
                          setDisputeOpen(true)
                          setConfirming(false)
                        }}
                        className="rounded-lg border border-red-300 bg-white px-3 py-2 text-sm font-medium text-red-700 transition-colors enabled:hover:bg-red-50 disabled:opacity-50"
                      >
                        Dispute result
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2 rounded-lg bg-white p-3">
                      <p className="text-sm text-slate-900">
                        Confirm this result? Confirmed results are final and
                        can&apos;t be edited later.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={acting !== null}
                          onClick={() => void handleConfirm()}
                          className="rounded-lg bg-emerald-700 px-3 py-1.5 text-sm font-medium text-white transition-colors enabled:hover:bg-emerald-800 disabled:opacity-50"
                        >
                          {acting === 'confirm'
                            ? 'Confirming…'
                            : 'Yes, confirm result'}
                        </button>
                        <button
                          type="button"
                          disabled={acting !== null}
                          onClick={() => setConfirming(false)}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50 disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {disputeOpen ? (
                    <div className="space-y-2 rounded-lg bg-white p-3">
                      <label
                        htmlFor="dispute-reason"
                        className="block text-sm font-medium text-slate-900"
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
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <p className="text-xs text-slate-500">
                        {disputeReason.length}/500
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={acting !== null}
                          onClick={() => void handleDispute()}
                          className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-medium text-white transition-colors enabled:hover:bg-red-700 disabled:opacity-50"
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
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50 disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : isParticipant ? (
                <p className="text-sm text-amber-900">
                  Waiting for an opposing player to confirm or dispute the
                  result.
                </p>
              ) : null}
            </section>
          ) : null}

          {match.state === 'disputed' ? (
            <section
              aria-labelledby="disputed-heading"
              className="space-y-3 rounded-lg border border-red-200 bg-red-50 p-4"
            >
              <div className="space-y-1">
                <h2
                  id="disputed-heading"
                  className="text-sm font-semibold text-red-800"
                >
                  Disputed
                </h2>
                {match.open_dispute ? (
                  <>
                    <p className="text-sm text-red-800">
                      {match.open_dispute.reason
                        ? match.open_dispute.reason
                        : 'No reason was given.'}
                    </p>
                    <p className="text-xs text-red-700">
                      Opened by{' '}
                      {participantName(
                        match.participants,
                        match.open_dispute.opened_by,
                      )}{' '}
                      ·{' '}
                      <time dateTime={match.open_dispute.created_at}>
                        {new Date(
                          match.open_dispute.created_at,
                        ).toLocaleString()}
                      </time>
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-red-800">
                    A player disputed this result.
                  </p>
                )}
              </div>

              {actionError ? (
                <p role="alert" className="text-sm text-red-600">
                  {actionError}
                </p>
              ) : null}

              {match.can_resolve ? (
                <div className="space-y-3">
                  {resolveConfirm ? (
                    <div className="space-y-2 rounded-lg bg-white p-3">
                      <p className="text-sm text-slate-900">
                        {resolveConfirm === 'valid'
                          ? 'Resolve this dispute as valid? Valid results are final and can’t be changed later.'
                          : 'Void this result? Voided results are final and won’t count for ratings or XP.'}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={acting !== null}
                          onClick={() => void handleResolve(resolveConfirm)}
                          className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white transition-colors enabled:hover:bg-slate-800 disabled:opacity-50"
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
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50 disabled:opacity-50"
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
                        className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-medium text-white transition-colors enabled:hover:bg-emerald-800 disabled:opacity-50"
                      >
                        Resolve valid
                      </button>
                      <button
                        type="button"
                        disabled={acting !== null}
                        onClick={() => setResolveConfirm('voided')}
                        className="rounded-lg border border-red-300 bg-white px-3 py-2 text-sm font-medium text-red-700 transition-colors enabled:hover:bg-red-50 disabled:opacity-50"
                      >
                        Resolve voided
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-red-800">
                  Waiting for a group admin to resolve this dispute.
                </p>
              )}
            </section>
          ) : null}

          {match.state === 'valid' ? (
            <p className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800">
              This result is final and agreed.
            </p>
          ) : null}

          {match.state === 'voided' ? (
            <p className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
              This result was voided and doesn’t count for ratings or XP.
            </p>
          ) : null}

          {match.state === 'expired' ? (
            <p className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
              This match expired before a result was submitted.
            </p>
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
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50"
              >
                Edit result
              </button>
            )
          ) : null}

          {match.state === 'open' ? <InvitePanel matchID={match.id} /> : null}

          <section
            aria-labelledby="timeline-heading"
            className="space-y-3 rounded-lg border border-slate-200 bg-white p-4"
          >
            <h2
              id="timeline-heading"
              className="text-sm font-semibold text-slate-900"
            >
              Timeline
            </h2>
            {match.events.length === 0 ? (
              <p className="text-sm text-slate-500">No activity yet.</p>
            ) : (
              <ol className="space-y-3">
                {match.events.map((event) => (
                  <li key={event.id} className="space-y-0.5">
                    <p className="text-sm text-slate-900">
                      {eventSummary(event, match)}
                    </p>
                    <time
                      dateTime={event.created_at}
                      className="text-xs text-slate-500"
                    >
                      {new Date(event.created_at).toLocaleString()}
                    </time>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </PullToRefresh>
    </main>
  )
}
