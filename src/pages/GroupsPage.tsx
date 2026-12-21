import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../api/client'
import { listGroups } from '../api/groups'
import type { GroupSummary } from '../api/types'
import { useAuth } from '../auth/AuthContext'

type LoadState =
  | { status: 'loading' }
  | { status: 'loaded'; groups: GroupSummary[] }
  | { status: 'error'; message: string }

export function GroupsPage() {
  const { refresh } = useAuth()
  const [state, setState] = useState<LoadState>({ status: 'loading' })

  const applyLoaded = useCallback((groups: GroupSummary[]) => {
    setState({ status: 'loaded', groups })
  }, [])

  const applyFailed = useCallback((caught: unknown) => {
    setState({
      status: 'error',
      message:
        caught instanceof Error
          ? caught.message
          : 'Could not load your groups.',
    })
  }, [])

  const load = useCallback(async () => {
    try {
      applyLoaded(await listGroups())
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return
      }

      applyFailed(caught)
    }
  }, [applyFailed, applyLoaded, refresh])

  useEffect(() => {
    let active = true

    listGroups().then(
      (groups) => {
        if (active) applyLoaded(groups)
      },
      (caught: unknown) => {
        if (!active) return

        if (caught instanceof ApiError && caught.status === 401) {
          void refresh()
          return
        }

        applyFailed(caught)
      },
    )

    return () => {
      active = false
    }
  }, [applyFailed, applyLoaded, refresh])

  function retry() {
    setState({ status: 'loading' })
    void load()
  }

  if (state.status === 'loading') {
    return (
      <main className="mx-auto max-w-md px-4 py-8">
        <p role="status" className="text-sm text-slate-500">
          Loading your groups…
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
          onClick={() => retry()}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors enabled:hover:bg-slate-800 disabled:opacity-50"
        >
          Try again
        </button>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight">Your groups</h1>
        <Link
          to="/groups/new"
          className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-slate-800"
        >
          Create group
        </Link>
      </div>

      {state.groups.length === 0 ? (
        <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-600">
            You are not in any groups yet. Create one, or open an invite link a
            teammate shared with you.
          </p>
          <Link
            to="/groups/new"
            className="inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800"
          >
            Create your first group
          </Link>
        </section>
      ) : (
        <ul className="space-y-2">
          {state.groups.map((group) => (
            <li key={group.id}>
              <Link
                to={`/groups/${group.id}`}
                className="block rounded-lg border border-slate-200 bg-white px-4 py-3 transition-colors hover:border-slate-300 hover:bg-slate-50"
              >
                <p className="font-medium text-slate-900">{group.name}</p>
                {group.description ? (
                  <p className="text-sm text-slate-600">{group.description}</p>
                ) : null}
                <p className="text-sm text-slate-500 capitalize">
                  {group.role}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
