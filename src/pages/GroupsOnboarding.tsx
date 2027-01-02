import { useCallback, useEffect, useState } from 'react'
import { Navigate } from 'react-router'
import { ApiError } from '../api/client'
import { listGroups } from '../api/groups'
import { useAuth } from '../auth/AuthContext'
import { CreateGroupForm } from '../components/CreateGroupForm'
import { MascotSticker } from '../components/Brand'
import { Icon } from '../components/icons'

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
        <p role="status" className="text-sm font-semibold text-muted">
          Loading…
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
          onClick={() => retry()}
          className="rounded-xl bg-brand px-4 py-2 text-sm font-extrabold text-white shadow-[0_3px_0_#3730A3] transition enabled:hover:bg-brand-dark disabled:opacity-50"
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
    <main className="mx-auto max-w-md space-y-4 px-4 py-6">
      <section className="flex items-center gap-2 rounded-[20px] border-[1.5px] border-brand-border bg-brand-soft py-2 pr-3.5 pl-1.5">
        <MascotSticker pose="wave" size={82} className="-ml-1 shrink-0" />
        <div className="space-y-1">
          <h1 className="font-display text-xl leading-tight font-bold tracking-tight text-ink">
            Welcome{me?.name ? `, ${me.name}` : ''}
          </h1>
          <p className="text-xs leading-snug font-bold text-muted">
            You&apos;re not in a group yet. Start a crew in two quick steps — or
            open a teammate&apos;s invite link.
          </p>
        </div>
      </section>

      <CreateGroupForm />

      <div className="flex items-start gap-2 px-1.5">
        <Icon name="link" size={16} className="mt-0.5 shrink-0 text-brand" />
        <p className="text-xs leading-snug font-bold text-muted">
          Have an invite link? Open it in your browser while signed in to join
          straight away.
        </p>
      </div>
    </main>
  )
}
