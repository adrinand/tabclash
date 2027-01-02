import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../api/client'
import { listGroups } from '../api/groups'
import { listMyMatches } from '../api/matches'
import type { Match } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { MatchList } from '../components/MatchList'
import { PullToRefresh } from '../components/PullToRefresh'
import { RefreshButton } from '../components/RefreshButton'
import { Icon } from '../components/icons'

type State =
  | { status: 'loading' }
  | { status: 'loaded'; matches: Match[]; nextCursor: string | null }
  | { status: 'error'; message: string }

export function MatchesPage() {
  const { me, refresh } = useAuth()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [groupNames, setGroupNames] = useState<Record<string, string>>({})

  const refreshList = useCallback(async () => {
    setRefreshing(true)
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
    } finally {
      setRefreshing(false)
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

  useEffect(() => {
    let active = true

    listGroups().then(
      (groups) => {
        if (!active) return
        setGroupNames(
          Object.fromEntries(groups.map((group) => [group.id, group.name])),
        )
      },
      () => {
        // Group names are a nice-to-have on the card; the list still works.
      },
    )

    return () => {
      active = false
    }
  }, [])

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

  return (
    <main className="mx-auto max-w-md px-4 py-6">
      <PullToRefresh onRefresh={refreshList} disabled={refreshing}>
        {state.status === 'loading' ? (
          <p role="status" className="text-sm font-bold text-muted">
            Loading your matches…
          </p>
        ) : state.status === 'error' ? (
          <div className="flex flex-col items-start gap-3">
            <p role="alert" className="text-sm font-bold text-lose-ink">
              {state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                setState({ status: 'loading' })
                void refreshList()
              }}
              className="rounded-xl bg-brand px-4 py-2 text-sm font-extrabold text-white shadow-[0_3px_0_#3730A3] transition enabled:hover:bg-brand-dark disabled:opacity-50"
            >
              Try again
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h1 className="font-display text-[26px] leading-tight font-bold tracking-tight text-ink">
                  Your matches
                </h1>
                <p className="text-xs font-semibold text-muted">
                  Every score you&apos;ve played, all in one place.
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <RefreshButton
                  onClick={() => void refreshList()}
                  loading={refreshing}
                />
                <Link
                  to="/matches/new"
                  className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl bg-brand px-3 text-xs font-extrabold whitespace-nowrap text-white shadow-[0_2px_0_#3730A3] transition hover:bg-brand-dark active:translate-y-0.5 active:shadow-none"
                >
                  <Icon name="plus" size={14} />
                  New match
                </Link>
              </div>
            </div>

            <MatchList
              matches={state.matches}
              viewerId={me?.id ?? null}
              personal
              groupNames={groupNames}
              emptyMessage="No matches yet. Create one to get started."
            />

            {loadMoreError ? (
              <p role="alert" className="text-sm font-bold text-lose-ink">
                {loadMoreError}
              </p>
            ) : null}

            {state.nextCursor ? (
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void loadMore()}
                className="w-full rounded-xl border-[1.5px] border-line-strong bg-white px-4 py-2 text-sm font-extrabold text-ink transition enabled:hover:bg-sand disabled:opacity-50"
              >
                {loadingMore ? 'Loading…' : 'Load more'}
              </button>
            ) : null}
          </div>
        )}
      </PullToRefresh>
    </main>
  )
}
