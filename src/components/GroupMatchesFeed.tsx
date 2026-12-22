import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../api/client'
import { listMembers } from '../api/groups'
import { listGroupMatches } from '../api/matches'
import type {
  GroupDetail,
  GroupMember,
  Match,
  MatchFormat,
  MatchState,
  Sport,
} from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { MatchList } from './MatchList'
import { SelectMenu } from './SelectMenu'

interface Filters {
  sport: '' | Sport
  format: '' | MatchFormat
  state: '' | MatchState
  player: string
}

const EMPTY_FILTERS: Filters = {
  sport: '',
  format: '',
  state: '',
  player: '',
}

function canCreateInGroup(group: GroupDetail): boolean {
  return (
    group.settings.match_creation === 'members' ||
    group.role === 'owner' ||
    group.role === 'admin'
  )
}

export function GroupMatchesFeed({ group }: { group: GroupDetail }) {
  const { refresh } = useAuth()
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  const [matches, setMatches] = useState<Match[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>(
    'loading',
  )
  const [error, setError] = useState<string | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null)
  const [members, setMembers] = useState<GroupMember[]>([])
  const listSeqRef = useRef(0)
  const loadMoreSeqRef = useRef(0)
  const membersSeqRef = useRef(0)

  const updateFilters = useCallback((patch: Partial<Filters>) => {
    listSeqRef.current += 1
    loadMoreSeqRef.current += 1
    setFilters((current) => ({ ...current, ...patch }))
    setMatches([])
    setNextCursor(null)
    setStatus('loading')
    setError(null)
    setLoadMoreError(null)
    setLoadingMore(false)
  }, [])

  const load = useCallback(async () => {
    const seq = ++listSeqRef.current
    loadMoreSeqRef.current += 1
    setStatus('loading')
    setError(null)
    setLoadMoreError(null)
    setLoadingMore(false)

    try {
      const page = await listGroupMatches(group.id, {
        sport: filters.sport || undefined,
        format: filters.format || undefined,
        state: filters.state || undefined,
        player: filters.player || undefined,
      })
      if (seq !== listSeqRef.current) return
      setMatches(page.matches)
      setNextCursor(page.next_cursor)
      setStatus('loaded')
    } catch (caught) {
      if (seq !== listSeqRef.current) return
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return
      }

      setError(
        caught instanceof Error ? caught.message : 'Could not load matches.',
      )
      setStatus('error')
    }
  }, [filters, group.id, refresh])

  useEffect(() => {
    let active = true
    const seq = ++listSeqRef.current

    listGroupMatches(group.id, {
      sport: filters.sport || undefined,
      format: filters.format || undefined,
      state: filters.state || undefined,
      player: filters.player || undefined,
    }).then(
      (page) => {
        if (!active || seq !== listSeqRef.current) return
        setMatches(page.matches)
        setNextCursor(page.next_cursor)
        setStatus('loaded')
        setError(null)
      },
      (caught: unknown) => {
        if (!active || seq !== listSeqRef.current) return

        if (caught instanceof ApiError && caught.status === 401) {
          void refresh()
          return
        }

        setError(
          caught instanceof Error ? caught.message : 'Could not load matches.',
        )
        setStatus('error')
      },
    )

    return () => {
      active = false
    }
  }, [filters, group.id, refresh])

  useEffect(() => {
    let active = true
    const seq = ++membersSeqRef.current

    listMembers(group.id).then(
      (items) => {
        if (active && seq === membersSeqRef.current) setMembers(items)
      },
      () => {
        // The player filter is optional; the match feed still works without it.
      },
    )

    return () => {
      active = false
    }
  }, [group.id])

  async function loadMore() {
    if (!nextCursor) {
      return
    }

    const listSeq = listSeqRef.current
    const moreSeq = ++loadMoreSeqRef.current
    setLoadingMore(true)
    setLoadMoreError(null)

    try {
      const page = await listGroupMatches(group.id, {
        cursor: nextCursor,
        sport: filters.sport || undefined,
        format: filters.format || undefined,
        state: filters.state || undefined,
        player: filters.player || undefined,
      })
      if (
        listSeq !== listSeqRef.current ||
        moreSeq !== loadMoreSeqRef.current
      ) {
        return
      }
      setMatches((current) => [...current, ...page.matches])
      setNextCursor(page.next_cursor)
    } catch (caught) {
      if (
        listSeq !== listSeqRef.current ||
        moreSeq !== loadMoreSeqRef.current
      ) {
        return
      }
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
      if (moreSeq === loadMoreSeqRef.current) {
        setLoadingMore(false)
      }
    }
  }

  return (
    <section aria-labelledby="group-matches-heading" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2
          id="group-matches-heading"
          className="text-sm font-semibold text-slate-900"
        >
          Matches
        </h2>
        {canCreateInGroup(group) ? (
          <Link
            to={`/matches/new?group=${encodeURIComponent(group.id)}`}
            className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-slate-800"
          >
            New match
          </Link>
        ) : (
          <p className="text-xs text-slate-500">
            Only admins and the owner can create matches.
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <SelectMenu
          ariaLabel="Filter by sport"
          value={filters.sport}
          onChange={(value) =>
            updateFilters({ sport: value as Filters['sport'] })
          }
          options={[
            { value: '', label: 'All sports' },
            { value: 'foosball', label: 'Foosball' },
            { value: 'table_tennis', label: 'Table tennis' },
          ]}
        />
        <SelectMenu
          ariaLabel="Filter by format"
          value={filters.format}
          onChange={(value) =>
            updateFilters({ format: value as Filters['format'] })
          }
          options={[
            { value: '', label: 'All formats' },
            { value: 'singles', label: 'Singles' },
            { value: 'doubles', label: 'Doubles' },
          ]}
        />
        <SelectMenu
          ariaLabel="Filter by state"
          value={filters.state}
          onChange={(value) =>
            updateFilters({ state: value as Filters['state'] })
          }
          options={[
            { value: '', label: 'All states' },
            { value: 'open', label: 'Open' },
            { value: 'pending', label: 'Pending' },
            { value: 'valid', label: 'Valid' },
            { value: 'disputed', label: 'Disputed' },
            { value: 'expired', label: 'Expired' },
            { value: 'voided', label: 'Voided' },
          ]}
        />
        <SelectMenu
          ariaLabel="Filter by player"
          value={filters.player}
          onChange={(value) => updateFilters({ player: value })}
          options={[
            { value: '', label: 'All players' },
            ...members.map((member) => ({
              value: member.user_id,
              label: member.name,
            })),
          ]}
        />
      </div>

      {status === 'loading' ? (
        <p role="status" className="text-sm text-slate-500">
          Loading matches…
        </p>
      ) : status === 'error' ? (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50"
          >
            Try again
          </button>
        </div>
      ) : (
        <MatchList
          matches={matches}
          emptyMessage="No matches in this group yet."
        />
      )}

      {loadMoreError ? (
        <p role="alert" className="text-sm text-red-600">
          {loadMoreError}
        </p>
      ) : null}

      {nextCursor ? (
        <button
          type="button"
          disabled={loadingMore}
          onClick={() => void loadMore()}
          className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50 disabled:opacity-50"
        >
          {loadingMore ? 'Loading…' : 'Load more'}
        </button>
      ) : null}
    </section>
  )
}
