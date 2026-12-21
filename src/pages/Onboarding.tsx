import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { ApiError } from '../api/client'
import { createGroup, listGroups } from '../api/groups'
import { useAuth } from '../auth/AuthContext'

type State =
  | { status: 'loading' }
  | { status: 'empty' }
  | { status: 'has_groups' }
  | { status: 'error'; message: string }

export function Onboarding() {
  const { me, refresh } = useAuth()
  const navigate = useNavigate()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [creating, setCreating] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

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

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)

    const trimmedName = name.trim()

    if (!trimmedName) {
      setFormError('Enter a name for your group.')
      return
    }

    if (trimmedName.length > 100) {
      setFormError('Group name must be 100 characters or fewer.')
      return
    }

    if (description.length > 1000) {
      setFormError('Description must be 1000 characters or fewer.')
      return
    }

    setCreating(true)

    try {
      const group = await createGroup({
        name: trimmedName,
        description,
      })
      navigate(`/groups/${group.id}`, { replace: true })
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return
      }

      setFormError(
        caught instanceof ApiError
          ? caught.message
          : 'Could not create the group. Try again.',
      )
    } finally {
      setCreating(false)
    }
  }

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
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
        >
          Try again
        </button>
      </main>
    )
  }

  if (state.status === 'has_groups') {
    return <Navigate to="/" replace />
  }

  return (
    <main className="mx-auto max-w-md space-y-6 px-4 py-8">
      <header className="space-y-2">
        <h1 className="text-xl font-semibold tracking-tight">
          Welcome{me?.name ? `, ${me.name}` : ''}
        </h1>
        <p className="text-sm text-slate-600">
          You are not in a group yet. Create one to get started, or open an
          invite link a teammate shared with you.
        </p>
      </header>

      <form
        aria-labelledby="create-group-heading"
        onSubmit={(event) => void handleCreate(event)}
        className="space-y-4 rounded-lg border border-slate-200 bg-white p-4"
      >
        <h2
          id="create-group-heading"
          className="text-sm font-semibold text-slate-900"
        >
          Create a group
        </h2>

        <div className="space-y-1">
          <label htmlFor="new-group-name" className="text-sm text-slate-700">
            Group name
          </label>
          <input
            id="new-group-name"
            value={name}
            maxLength={100}
            onChange={(event) => setName(event.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="new-group-description"
            className="text-sm text-slate-700"
          >
            Description (optional)
          </label>
          <textarea
            id="new-group-description"
            value={description}
            maxLength={1000}
            rows={3}
            onChange={(event) => setDescription(event.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        {formError ? (
          <p role="alert" className="text-sm text-red-600">
            {formError}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={creating}
          className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {creating ? 'Creating…' : 'Create group'}
        </button>
      </form>

      <p className="text-xs text-slate-500">
        Have an invite link? Open it in your browser while signed in to join the
        group.
      </p>
    </main>
  )
}
