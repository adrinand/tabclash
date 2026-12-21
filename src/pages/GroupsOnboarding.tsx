import { useCallback, useEffect, useState } from 'react'
import { Navigate } from 'react-router'
import { ApiError } from '../api/client'
import { listGroups } from '../api/groups'
import { useAuth } from '../auth/AuthContext'
import { CreateGroupForm } from '../components/CreateGroupForm'

type State =
  | { status: 'loading' }
  | { status: 'empty' }
  | { status: 'has_groups' }
  | { status: 'error'; message: string }

export function GroupsOnboarding() {
  const { me, refresh } = useAuth()
  const [state, setState] = useState<State>({ status: 'loading' })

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
      const groups = await listGroups()
      setState({ status: groups.length === 0 ? 'empty' : 'has_groups' })
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return
      }

      applyFailed(caught)
    }
  }, [applyFailed, refresh])

  useEffect(() => {
    let active = true

    listGroups().then(
      (groups) => {
        if (active) {
          setState({ status: groups.length === 0 ? 'empty' : 'has_groups' })
        }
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
  }, [applyFailed, refresh])

  function retry() {
    setState({ status: 'loading' })
    void load()
  }

  if (state.status === 'loading') {
    return (
      <main className="mx-auto max-w-md px-4 py-8">
        <p role="status" className="text-sm text-slate-500">
          Loading…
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

  if (state.status === 'has_groups') {
    return <Navigate to="/groups" replace />
  }

  return (
    <main className="mx-auto max-w-md space-y-6 px-4 py-8">
      <header className="space-y-2">
        <h1 className="text-xl font-semibold tracking-tight">
          Welcome{me?.name ? `, ${me.name}` : ''}
        </h1>
        <p className="text-sm text-slate-600">
          You are not in a group yet. Answer two quick questions to create one,
          or open an invite link a teammate shared with you.
        </p>
      </header>

      <CreateGroupForm />

      <p className="text-xs text-slate-500">
        Have an invite link? Open it in your browser while signed in to join the
        group.
      </p>
    </main>
  )
}
