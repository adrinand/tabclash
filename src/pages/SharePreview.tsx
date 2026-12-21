import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { ApiError } from '../api/client'
import {
  joinSharedMatch,
  previewSharedMatch,
  sharedMatchStreamPath,
} from '../api/matches'
import type { MatchPreview, MatchSide } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { rememberRedirect } from '../auth/redirect'
import {
  FORMAT_LABELS,
  MatchStateBadge,
  SPORT_LABELS,
} from '../components/MatchList'
import { useMatchStream } from '../hooks/useMatchStream'

type State =
  | { status: 'loading' }
  | { status: 'loaded'; preview: MatchPreview }
  | { status: 'error'; message: string }

function joinErrorMessage(caught: unknown): string {
  if (caught instanceof ApiError) {
    if (caught.status === 403) {
      return 'Only members of this group can join. Ask a group admin for an invite.'
    }
    if (caught.status === 409) {
      return 'That team is full or the match is no longer open.'
    }
    if (caught.status === 404) {
      return 'This share link is invalid or no longer active.'
    }
    if (caught.status === 429) {
      return 'Too many join attempts. Wait a moment and try again.'
    }
    return caught.message
  }

  return 'Could not join the match. Try again.'
}

function previewErrorMessage(caught: unknown): string {
  if (caught instanceof ApiError && caught.status === 404) {
    return 'This share link is invalid or no longer active.'
  }

  return caught instanceof Error ? caught.message : 'Could not load this match.'
}

interface SharePreviewLocationState {
  autoJoinSide?: MatchSide
}

export function SharePreview() {
  const { token = '' } = useParams()
  return <SharePreviewView key={token} token={token} />
}

function SharePreviewView({ token }: { token: string }) {
  const location = useLocation()
  const navigate = useNavigate()
  const autoJoinSide = (location.state as SharePreviewLocationState | null)
    ?.autoJoinSide
  const { status: authStatus, me, refresh } = useAuth()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [joinError, setJoinError] = useState<string | null>(null)
  const [joiningSide, setJoiningSide] = useState<MatchSide | null>(null)
  const attemptedRef = useRef<string | null>(null)
  const loadSeqRef = useRef(0)

  const refreshPreview = useCallback(async () => {
    const seq = ++loadSeqRef.current

    try {
      const nextPreview = await previewSharedMatch(token)

      if (seq === loadSeqRef.current) {
        setState({ status: 'loaded', preview: nextPreview })
      }
    } catch (caught) {
      if (seq !== loadSeqRef.current) {
        return
      }

      setState({ status: 'error', message: previewErrorMessage(caught) })
    }
  }, [token])

  useEffect(() => {
    let active = true
    const seq = ++loadSeqRef.current

    previewSharedMatch(token).then(
      (preview) => {
        if (active && seq === loadSeqRef.current) {
          setState({ status: 'loaded', preview })
        }
      },
      (caught: unknown) => {
        if (!active || seq !== loadSeqRef.current) return

        setState({ status: 'error', message: previewErrorMessage(caught) })
      },
    )

    return () => {
      active = false
      loadSeqRef.current += 1
    }
  }, [token])

  useMatchStream(
    state.status === 'loaded' && state.preview.state === 'open'
      ? sharedMatchStreamPath(token)
      : null,
    refreshPreview,
  )

  const join = useCallback(
    async (side: MatchSide) => {
      setJoiningSide(side)
      setJoinError(null)

      try {
        const detail = await joinSharedMatch(token, side)
        navigate(`/matches/${detail.id}`, { replace: true })
      } catch (caught) {
        if (caught instanceof ApiError && caught.status === 401) {
          await refresh()
          return
        }

        setJoinError(joinErrorMessage(caught))
      } finally {
        setJoiningSide(null)
      }
    },
    [navigate, refresh, token],
  )

  useEffect(() => {
    if (
      authStatus !== 'authenticated' ||
      state.status !== 'loaded' ||
      (autoJoinSide !== 'A' && autoJoinSide !== 'B')
    ) {
      return
    }

    const attemptKey = `${token}:${autoJoinSide}`
    if (attemptedRef.current === attemptKey) {
      return
    }

    attemptedRef.current = attemptKey
    navigate(`${location.pathname}${location.search}`, {
      replace: true,
      state: null,
    })

    if (
      state.preview.state !== 'open' ||
      !state.preview.open_slots.includes(autoJoinSide)
    ) {
      return
    }

    queueMicrotask(() => {
      void join(autoJoinSide)
    })
  }, [
    authStatus,
    autoJoinSide,
    join,
    location.pathname,
    location.search,
    navigate,
    state,
    token,
  ])

  function handleJoinClick(side: MatchSide) {
    if (authStatus === 'unauthenticated') {
      const path = `/m/${encodeURIComponent(token)}?join=${side}`
      rememberRedirect(path)
      navigate('/signin', { state: { from: path } })
      return
    }

    if (authStatus === 'authenticated') {
      void join(side)
    }
  }

  if (state.status === 'loading') {
    return (
      <main className="mx-auto max-w-md px-4 py-8">
        <p role="status" className="text-sm text-slate-500">
          Loading the shared match…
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
        <Link
          to="/signin"
          className="text-sm underline transition-colors hover:text-slate-900"
        >
          Back to sign in
        </Link>
      </main>
    )
  }

  const { preview } = state
  const isParticipant =
    me !== null &&
    preview.participants.some((participant) => participant.user_id === me.id)
  const sides: MatchSide[] = ['A', 'B']

  return (
    <main className="mx-auto max-w-md space-y-5 px-4 py-6">
      <div className="flex items-center justify-between gap-3">
        <span className="text-lg font-semibold tracking-tight">Tabclash</span>
        {authStatus === 'authenticated' ? (
          <Link to="/" className="text-sm text-slate-600 underline">
            Home
          </Link>
        ) : (
          <Link to="/signin" className="text-sm text-slate-600 underline">
            Sign in
          </Link>
        )}
      </div>

      <header className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-xl font-semibold tracking-tight">
            {SPORT_LABELS[preview.sport]} · {FORMAT_LABELS[preview.format]}
          </h1>
          <MatchStateBadge state={preview.state} />
        </div>
        <p className="text-sm text-slate-600">Best of {preview.best_of}</p>
        {preview.group ? (
          <p className="text-sm text-slate-600">
            Group match · {preview.group.name}
          </p>
        ) : (
          <p className="rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600">
            General match · counts only for the general board.
          </p>
        )}
      </header>

      <section aria-label="Participants" className="grid grid-cols-2 gap-3">
        {sides.map((side) => {
          const players = preview.participants.filter(
            (participant) => participant.side === side,
          )
          const openCount = preview.open_slots.filter(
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

      {joinError ? (
        <p role="alert" className="text-sm text-red-600">
          {joinError}
        </p>
      ) : null}

      {preview.state !== 'open' ? (
        <p className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
          This match is no longer open for joining.
        </p>
      ) : isParticipant ? (
        <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-700">
            You are already in this match.
          </p>
          <button
            type="button"
            disabled={joiningSide !== null}
            onClick={() => handleJoinClick('A')}
            className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors enabled:hover:bg-slate-800 disabled:opacity-50"
          >
            {joiningSide !== null ? 'Opening…' : 'Open match'}
          </button>
        </div>
      ) : preview.open_slots.length === 0 ? (
        <p className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
          This match is full.
        </p>
      ) : (
        <section
          aria-labelledby="join-heading"
          className="space-y-3 rounded-lg border border-slate-200 bg-white p-4"
        >
          <h2
            id="join-heading"
            className="text-sm font-semibold text-slate-900"
          >
            Join a team
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {sides.map((side) => {
              const open = preview.open_slots.includes(side)
              return (
                <button
                  key={side}
                  type="button"
                  disabled={
                    !open || authStatus === 'loading' || joiningSide !== null
                  }
                  onClick={() => handleJoinClick(side)}
                  className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors enabled:hover:bg-slate-800 disabled:opacity-40"
                >
                  {joiningSide === side ? 'Joining…' : `Join Team ${side}`}
                </button>
              )
            })}
          </div>
          {authStatus === 'unauthenticated' ? (
            <p className="text-xs text-slate-500">
              You&apos;ll be asked to sign in and then returned to this page.
            </p>
          ) : null}
          {preview.group ? (
            <p className="text-xs text-slate-500">
              Only current members of {preview.group.name} can join this match.
            </p>
          ) : null}
        </section>
      )}
    </main>
  )
}
