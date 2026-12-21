import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { ApiError } from '../api/client'
import { createGroup, listGroups, updateGroup } from '../api/groups'
import type { BestOf, Sport, SportSettings } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { SelectMenu } from '../components/SelectMenu'

const SPORTS: Sport[] = ['foosball', 'table_tennis']

const SPORT_LABELS: Record<Sport, string> = {
  foosball: 'Foosball',
  table_tennis: 'Table tennis',
}

const BEST_OF_OPTIONS: Record<Sport, BestOf[]> = {
  foosball: ['any', 1, 3, 5, 7, 9],
  table_tennis: ['any', 1, 3, 5, 7, 9, 11],
}

function defaultSports(): Record<Sport, SportSettings> {
  return {
    foosball: { enabled: true, best_of: 'any' },
    table_tennis: { enabled: true, best_of: 'any' },
  }
}

type State =
  | { status: 'loading' }
  | { status: 'empty' }
  | { status: 'has_groups' }
  | { status: 'error'; message: string }

export function Onboarding() {
  const { me, refresh } = useAuth()
  const navigate = useNavigate()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [step, setStep] = useState<0 | 1>(0)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [sports, setSports] = useState(defaultSports)
  const [createdGroupId, setCreatedGroupId] = useState<string | null>(null)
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

  function validateDetails(): string | null {
    const trimmedName = name.trim()

    if (!trimmedName) {
      return 'Enter a name for your group.'
    }

    if (trimmedName.length > 100) {
      return 'Group name must be 100 characters or fewer.'
    }

    if (description.length > 1000) {
      return 'Description must be 1000 characters or fewer.'
    }

    return null
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (step === 0) {
      const error = validateDetails()
      setFormError(error)

      if (!error) {
        setStep(1)
      }

      return
    }

    void handleCreate()
  }

  async function handleCreate() {
    setFormError(null)

    if (!SPORTS.some((sport) => sports[sport].enabled)) {
      setFormError('Keep at least one sport enabled.')
      return
    }

    const trimmedName = name.trim()
    let groupId = createdGroupId
    setCreating(true)

    try {
      if (!groupId) {
        const group = await createGroup({
          name: trimmedName,
          description,
        })
        groupId = group.id
        setCreatedGroupId(group.id)
      }

      await updateGroup(groupId, {
        name: trimmedName,
        description,
        settings: { sports },
      })
      navigate(`/groups/${groupId}`, { replace: true })
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return
      }

      const message =
        caught instanceof ApiError
          ? caught.message
          : 'Could not create the group. Try again.'

      setFormError(
        groupId
          ? `Your group was created, but its settings could not be saved. ${message}`
          : message,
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
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors enabled:hover:bg-slate-800 disabled:opacity-50"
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
          You are not in a group yet. Answer two quick questions to create one,
          or open an invite link a teammate shared with you.
        </p>
      </header>

      <form
        aria-labelledby="create-group-heading"
        onSubmit={handleSubmit}
        className="space-y-5 rounded-lg border border-slate-200 bg-white p-4"
      >
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Step {step + 1} of 2
          </p>
          <div className="flex gap-1.5" aria-hidden="true">
            <span className="h-1.5 flex-1 rounded-full bg-slate-900" />
            <span
              className={`h-1.5 flex-1 rounded-full ${
                step === 1 ? 'bg-slate-900' : 'bg-slate-200'
              }`}
            />
          </div>
        </div>

        {step === 0 ? (
          <>
            <h2
              id="create-group-heading"
              className="text-sm font-semibold text-slate-900"
            >
              What&apos;s your group called?
            </h2>

            <div className="space-y-1">
              <label
                htmlFor="new-group-name"
                className="text-sm text-slate-700"
              >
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
          </>
        ) : (
          <>
            <h2
              id="create-group-heading"
              className="text-sm font-semibold text-slate-900"
            >
              What does your group play?
            </h2>
            <p className="text-xs text-slate-500">
              Pick the enabled sports and default best-of format. You can change
              these later in settings.
            </p>

            <fieldset className="space-y-3">
              <legend className="sr-only">Enabled sports</legend>
              {SPORTS.map((sport) => (
                <div
                  key={sport}
                  className={`space-y-3 rounded-xl border p-3 transition-colors ${
                    sports[sport].enabled
                      ? 'border-slate-300 bg-white'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <label className="flex cursor-pointer items-center gap-3 text-sm font-medium text-slate-900">
                    <input
                      type="checkbox"
                      checked={sports[sport].enabled}
                      onChange={(event) =>
                        setSports((current) => ({
                          ...current,
                          [sport]: {
                            ...current[sport],
                            enabled: event.target.checked,
                          },
                        }))
                      }
                      className="h-4 w-4 accent-slate-900"
                    />
                    {SPORT_LABELS[sport]}
                  </label>
                  <div className="flex items-center justify-between gap-3 pl-7">
                    <label
                      htmlFor={`onboarding-best-of-${sport}`}
                      className="text-xs text-slate-600"
                    >
                      Best of
                    </label>
                    <div className="w-32">
                      <SelectMenu
                        id={`onboarding-best-of-${sport}`}
                        ariaLabel={`${SPORT_LABELS[sport]} best of`}
                        value={String(sports[sport].best_of)}
                        disabled={!sports[sport].enabled}
                        onChange={(value) => {
                          const bestOf: BestOf =
                            value === 'any' ? 'any' : Number(value)
                          setSports((current) => ({
                            ...current,
                            [sport]: { ...current[sport], best_of: bestOf },
                          }))
                        }}
                        options={BEST_OF_OPTIONS[sport].map((value) => ({
                          value: String(value),
                          label: value === 'any' ? 'Any' : String(value),
                        }))}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </fieldset>
          </>
        )}

        {formError ? (
          <p role="alert" className="text-sm text-red-600">
            {formError}
          </p>
        ) : null}

        {step === 1 && createdGroupId ? (
          <p className="text-xs text-slate-600">
            Your group exists with default settings.{' '}
            <Link
              to={`/groups/${createdGroupId}`}
              className="font-medium underline transition-colors hover:text-slate-900"
            >
              Open it now
            </Link>{' '}
            or try saving your settings again.
          </p>
        ) : null}

        <div className="flex gap-3">
          {step === 1 ? (
            <button
              type="button"
              disabled={creating}
              onClick={() => {
                setStep(0)
                setFormError(null)
              }}
              className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50 disabled:opacity-50"
            >
              Back
            </button>
          ) : null}
          <button
            type="submit"
            disabled={creating}
            className="flex-1 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors enabled:hover:bg-slate-800 disabled:opacity-50"
          >
            {step === 0 ? 'Continue' : creating ? 'Creating…' : 'Create group'}
          </button>
        </div>
      </form>

      <p className="text-xs text-slate-500">
        Have an invite link? Open it in your browser while signed in to join the
        group.
      </p>
    </main>
  )
}
