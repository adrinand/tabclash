import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../api/client'
import { listMyMatches } from '../api/matches'
import type { Match } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { MatchList } from '../components/MatchList'

type State =
  | { status: 'loading' }
  | { status: 'loaded'; matches: Match[]; nextCursor: string | null }
  | { status: 'error'; message: string }

export function MatchesPage() {
  const { refresh } = useAuth()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const page = await listMyMatches()
      setState({
        status: 'loaded',
        matches: page.matches,
        nextCursor: page.next_cursor,
      })
      setLoadMoreError(null)
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return
      }

      setState({
        status: 'error',
        message:
          caught instanceof Error
            ? caught.message
            : 'Could not load your matches.',
      })
    }
  }, [refresh])

  useEffect(() => {
    let active = true

    listMyMatches().then(
      (page) => {
        if (active) {
          setState({
            status: 'loaded',
            matches: page.matches,
            nextCursor: page.next_cursor,
          })
        }
      },
      (caught: unknown) => {
        if (!active) return

        if (caught instanceof ApiError && caught.status === 401) {
          void refresh()
          return
        }

        setState({
          status: 'error',
          message:
            caught instanceof Error
              ? caught.message
              : 'Could not load your matches.',
        })
      },
    )

    return () => {
      active = false
    }
  }, [refresh])

  async function loadMore() {
    if (state.status !== 'loaded' || !state.nextCursor) {
      return
    }

    setLoadingMore(true)
    setLoadMoreError(null)

    try {
      const page = await listMyMatches({ cursor: state.nextCursor })
      setState((current) =>
        current.status === 'loaded'
          ? {
              status: 'loaded',
              matches: [...current.matches, ...page.matches],
              nextCursor: page.next_cursor,
            }
          : current,
      )
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return
      }

      setLoadMoreError(
        caught instanceof Error
          ? caught.message
          : 'Could not load more matches.',
      )
    } finally {
      setLoadingMore(false)
    }
  }

  if (state.status === 'loading') {
    return (
      <main className="mx-auto max-w-md px-4 py-8">
        <p role="status" className="text-sm text-slate-500">
          Loading your matches…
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
            void load()
          }}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors enabled:hover:bg-slate-800 disabled:opacity-50"
        >
          Try again
        </button>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-md space-y-5 px-4 py-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight">Your matches</h1>
        <Link
          to="/matches/new"
          className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-slate-800"
        >
          New match
        </Link>
      </div>

      <MatchList
        matches={state.matches}
        emptyMessage="No matches yet. Create one to get started."
      />

      {loadMoreError ? (
        <p role="alert" className="text-sm text-red-600">
          {loadMoreError}
        </p>
      ) : null}

      {state.nextCursor ? (
        <button
          type="button"
          disabled={loadingMore}
          onClick={() => void loadMore()}
          className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50 disabled:opacity-50"
        >
          {loadingMore ? 'Loading…' : 'Load more'}
        </button>
      ) : null}
    </main>
  )
}
