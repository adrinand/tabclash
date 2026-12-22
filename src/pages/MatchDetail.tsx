import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError } from '../api/client'
import {
  getMatch,
  matchStreamPath,
  shareMatch,
  submitMatchResult,
  type SubmitResultInput,
} from '../api/matches'
import type {
  MatchDetail as MatchDetailData,
  MatchEvent,
  MatchParticipant,
  MatchResultPreview,
  MatchShare,
  MatchSide,
} from '../api/types'
import { useAuth } from '../auth/AuthContext'
import {
  MatchStateBadge,
  FORMAT_LABELS,
  SPORT_LABELS,
} from '../components/MatchList'
import { ResultForm } from '../components/ResultForm'
import { ShareLinkPanel } from '../components/ShareLinkPanel'
import { useMatchStream } from '../hooks/useMatchStream'

type State =
  | { status: 'loading' }
  | { status: 'loaded'; match: MatchDetailData }
  | { status: 'error'; message: string }

function participantName(
  participants: MatchParticipant[],
  actorID: string | null,
): string {
  if (!actorID) {
    return 'System'
  }
  return participants.find((item) => item.user_id === actorID)?.name ?? 'Player'
}

function eventSummary(event: MatchEvent, match: MatchDetailData): string {
  const actor = participantName(match.participants, event.actor_id)
  const side =
    typeof event.data.side === 'string' ? ` Team ${event.data.side}` : ''

  switch (event.type) {
    case 'created':
      return `${actor} created the match`
    case 'shared':
      return `${actor} shared the match`
    case 'joined':
      return `${actor} joined${side}`
    case 'submitted':
      return `${actor} submitted the result`
    case 'confirmed':
      return `${actor} confirmed the result`
    case 'disputed':
      return `${actor} disputed the result`
    case 'voided':
      return `${actor} voided the result`
    case 'edited':
      return `${actor} edited the result`
    case 'general_excluded':
      return `${actor} excluded the match from general ratings`
    case 'general_reinstated':
      return `${actor} reinstated the match for general ratings`
    default:
      return `${actor}: ${event.type}`
  }
}

function formatPercent(weight: number): string {
  return `${Math.round(weight * 100)}%`
}

function matchErrorMessage(caught: unknown): string {
  if (caught instanceof ApiError && caught.status === 404) {
    return "This match doesn't exist, or you don't have access to it."
  }

  return caught instanceof Error ? caught.message : 'Could not load this match.'
}

export function MatchDetail() {
  const { id = '' } = useParams()
  return <MatchDetailView key={id} id={id} />
}

function MatchDetailView({ id }: { id: string }) {
  const { me, refresh } = useAuth()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [preview, setPreview] = useState<MatchResultPreview | null>(null)
  const loadSeqRef = useRef(0)

  const refreshMatch = useCallback(async () => {
    const seq = ++loadSeqRef.current

    try {
      const match = await getMatch(id)

      if (seq === loadSeqRef.current) {
        setState({ status: 'loaded', match })
      }
    } catch (caught) {
      if (seq !== loadSeqRef.current) {
        return
      }

      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return
      }

      setState({ status: 'error', message: matchErrorMessage(caught) })
    }
  }, [id, refresh])

  useEffect(() => {
    let active = true
    const seq = ++loadSeqRef.current

    getMatch(id).then(
      (match) => {
        if (active && seq === loadSeqRef.current) {
          setState({ status: 'loaded', match })
          setPreview(null)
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
  }, [id, refresh])

  useMatchStream(
    state.status === 'loaded' && state.match.state === 'open'
      ? matchStreamPath(state.match.id)
      : null,
    refreshMatch,
  )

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
            void refreshMatch()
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
  const isFull = match.open_slots.length === 0
  const sides: MatchSide[] = ['A', 'B']

  async function handleSubmitResult(input: SubmitResultInput) {
    try {
      const response = await submitMatchResult(match.id, input)
      setPreview(response.preview)

      const seq = ++loadSeqRef.current

      try {
        const refreshed = await getMatch(match.id)
        if (seq === loadSeqRef.current) {
          setState({ status: 'loaded', match: refreshed })
        }
      } catch (caught) {
        if (caught instanceof ApiError && caught.status === 401) {
          await refresh()
          return
        }

        setState((current) =>
          current.status === 'loaded' && current.match.id === match.id
            ? {
                status: 'loaded',
                match: {
                  ...current.match,
                  state: response.match.state,
                },
              }
            : current,
        )
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return
      }

      throw caught
    }
  }

  async function handleRegenerateShare(): Promise<MatchShare> {
    try {
      const response = await shareMatch(match.id, true)
      setState((current) =>
        current.status === 'loaded' && current.match.id === match.id
          ? {
              status: 'loaded',
              match: {
                ...current.match,
                share: { token: response.token, url: response.url },
                open_slots: response.open_slots,
              },
            }
          : current,
      )
      return { token: response.token, url: response.url }
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        throw new Error('Your session expired. Sign in again.', {
          cause: caught,
        })
      }

      throw caught
    }
  }

  return (
    <main className="mx-auto max-w-md space-y-5 px-4 py-6">
      <div className="flex flex-wrap items-center gap-4 text-sm">
        {match.group_id ? (
          <Link
            to={`/groups/${match.group_id}`}
            className="text-slate-600 underline transition-colors hover:text-slate-900"
          >
            Back to group
          </Link>
        ) : (
          <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
            General match
          </span>
        )}
        <Link
          to="/matches"
          className="text-slate-600 underline transition-colors hover:text-slate-900"
        >
          Your matches
        </Link>
      </div>

      <header className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-xl font-semibold tracking-tight">
            {SPORT_LABELS[match.sport]} · {FORMAT_LABELS[match.format]}
          </h1>
          <MatchStateBadge state={match.state} />
        </div>
        <p className="text-sm text-slate-600">
          Best of {match.best_of}
          {match.group_id ? ' · Group match' : ''}
        </p>
        {match.group_id ? null : (
          <p className="rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600">
            General match: it counts only for the general board and never
            appears in a group feed.
          </p>
        )}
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
                  <li
                    key={participant.user_id}
                    className="text-sm text-slate-900"
                  >
                    {participant.name}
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

      {match.state === 'pending' ? (
        <section
          aria-labelledby="pending-heading"
          className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-4"
        >
          <h2
            id="pending-heading"
            className="text-sm font-semibold text-amber-900"
          >
            Pending verification
          </h2>
          <p className="text-sm text-amber-900">
            Result submitted. Rating changes are pending until the result is
            confirmed.
          </p>
          {preview ? (
            <div className="space-y-1 text-sm text-amber-900">
              <p className="font-medium">
                {preview.scope === 'general'
                  ? 'General rating'
                  : 'Group rating'}
                : {preview.delta >= 0 ? '+' : ''}
                {preview.delta}
                {preview.leaderboard_position !== null
                  ? `, you are now #${preview.leaderboard_position}`
                  : ''}
              </p>
              {preview.scope === 'general' ? (
                <p className="text-xs">
                  Applied weight: {formatPercent(preview.weight)}
                  {preview.weight_reason ? ` — ${preview.weight_reason}` : ''}
                </p>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {match.state === 'open' && isParticipant && isFull ? (
        <ResultForm
          key={match.id}
          sport={match.sport}
          bestOf={match.best_of}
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
            A result can be submitted once every slot is filled through the
            share link.
          </p>
        </section>
      ) : null}

      <ShareLinkPanel
        share={match.share}
        onRegenerate={handleRegenerateShare}
      />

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
    </main>
  )
}
