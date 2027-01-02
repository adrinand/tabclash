import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiError } from '../api/client'
import { createGroup, updateGroup } from '../api/groups'
import type { BestOf, Sport, SportSettings } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { SelectMenu } from './SelectMenu'
import { Icon, SportIcon } from './icons'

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

export function CreateGroupForm() {
  const { refresh } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState<0 | 1>(0)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [sports, setSports] = useState(defaultSports)
  const [createdGroupId, setCreatedGroupId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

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

  return (
    <form
      aria-labelledby="create-group-heading"
      onSubmit={handleSubmit}
      className="space-y-5 rounded-[22px] border-[1.5px] border-line bg-white p-4 shadow-[0_2px_0_rgba(30,27,75,0.03)]"
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-brand-soft px-2.5 py-1 text-[10px] font-extrabold tracking-wide text-brand-ink uppercase">
            Step {step + 1} of 2
          </span>
          <span className="text-[11px] font-extrabold text-muted">
            {step === 0 ? 'Name & vibe' : 'Sports & formats'}
          </span>
        </div>
        <div className="flex gap-1.5" aria-hidden="true">
          <span className="h-[7px] flex-1 rounded-full bg-brand" />
          <span
            className={`h-[7px] flex-1 rounded-full ${
              step === 1 ? 'bg-brand' : 'bg-line'
            }`}
          />
        </div>
      </div>

      <div className="space-y-1">
        <h2
          id="create-group-heading"
          className="font-display text-[19px] font-semibold text-ink"
        >
          {step === 0
            ? "What's your group called?"
            : 'What does your group play?'}
        </h2>
        {step === 1 ? (
          <p className="text-xs font-semibold text-muted">
            Pick the sports your crew plays. You can tweak these later in
            settings.
          </p>
        ) : null}
      </div>

      {step === 0 ? (
        <>
          <div className="space-y-1">
            <label
              htmlFor="new-group-name"
              className="text-xs font-extrabold text-ink"
            >
              Group name
            </label>
            <input
              id="new-group-name"
              value={name}
              maxLength={100}
              placeholder="e.g. Riverside Rec Club"
              onChange={(event) => setName(event.target.value)}
              className="w-full rounded-xl border-[1.5px] border-line-strong bg-[#FFFDF8] px-3 py-2.5 text-sm font-bold text-ink placeholder:font-semibold placeholder:text-faint focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="new-group-description"
              className="text-xs font-extrabold text-ink"
            >
              Description (optional)
            </label>
            <textarea
              id="new-group-description"
              value={description}
              maxLength={1000}
              rows={3}
              placeholder="e.g. Foosball & table tennis after work."
              onChange={(event) => setDescription(event.target.value)}
              className="w-full rounded-xl border-[1.5px] border-line-strong bg-[#FFFDF8] px-3 py-2.5 text-sm font-bold text-ink placeholder:font-semibold placeholder:text-faint focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
            />
          </div>
        </>
      ) : (
        <fieldset className="space-y-2.5">
          <legend className="sr-only">Enabled sports</legend>
          {SPORTS.map((sport) => {
            const enabled = sports[sport].enabled
            const foos = sport === 'foosball'
            return (
              <div
                key={sport}
                className={`space-y-3 rounded-2xl border-[1.5px] p-3 transition-colors ${
                  foos
                    ? 'border-foos-border bg-[#FFFBF5]'
                    : 'border-tt-border bg-[#F5FFFC]'
                } ${enabled ? '' : 'opacity-60 grayscale-[35%]'}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <label className="flex cursor-pointer items-center gap-2.5 text-[15px] font-bold text-ink">
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={(event) =>
                        setSports((current) => ({
                          ...current,
                          [sport]: {
                            ...current[sport],
                            enabled: event.target.checked,
                          },
                        }))
                      }
                      className={`h-[18px] w-[18px] accent-brand ${
                        foos ? 'accent-foos-strong' : 'accent-tt'
                      }`}
                    />
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                        foos
                          ? 'bg-foos-soft text-foos-strong'
                          : 'bg-tt-soft text-tt-strong'
                      }`}
                    >
                      <SportIcon sport={sport} size={21} />
                    </span>
                    <span className="font-display font-semibold">
                      {SPORT_LABELS[sport]}
                    </span>
                  </label>
                  <span
                    className={`hidden rounded-full px-2 py-1 text-[10.5px] font-extrabold sm:inline ${
                      foos
                        ? 'bg-foos-soft text-foos-ink'
                        : 'bg-tt-soft text-tt-ink'
                    }`}
                  >
                    Target {foos ? '10' : '11'} pts
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 pl-[30px]">
                  <label
                    htmlFor={`create-group-best-of-${sport}`}
                    className="text-xs font-extrabold text-muted"
                  >
                    Best of
                  </label>
                  <div className="w-36">
                    <SelectMenu
                      id={`create-group-best-of-${sport}`}
                      ariaLabel={`${SPORT_LABELS[sport]} best of`}
                      value={String(sports[sport].best_of)}
                      disabled={!enabled}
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
            )
          })}
        </fieldset>
      )}

      {formError ? (
        <p
          role="alert"
          className="rounded-xl border border-lose-border bg-lose-pale px-3 py-2 text-sm font-bold text-lose-ink"
        >
          {formError}
        </p>
      ) : null}

      {step === 1 && createdGroupId ? (
        <p className="text-xs font-semibold text-muted">
          Your group exists with default settings.{' '}
          <Link
            to={`/groups/${createdGroupId}`}
            className="font-extrabold text-brand-ink underline"
          >
            Open it now
          </Link>{' '}
          or try saving your settings again.
        </p>
      ) : null}

      <div className="flex gap-2.5 pt-1">
        {step === 1 ? (
          <button
            type="button"
            disabled={creating}
            onClick={() => {
              setStep(0)
              setFormError(null)
            }}
            className="h-11 w-24 shrink-0 rounded-xl border-[1.5px] border-line-strong bg-white px-4 text-sm font-extrabold text-ink shadow-[0_2px_0_#EAE2D3] transition enabled:hover:bg-sand disabled:opacity-50"
          >
            Back
          </button>
        ) : null}
        <button
          type="submit"
          disabled={creating}
          className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-extrabold text-white shadow-[0_3px_0_#3730A3] transition enabled:hover:bg-brand-dark enabled:active:translate-y-0.5 enabled:active:shadow-none disabled:opacity-50"
        >
          {step === 0 ? 'Continue' : creating ? 'Creating…' : 'Create group'}
          {step === 0 ? (
            <Icon name="chevronRight" size={16} />
          ) : (
            <Icon name="sparkles" size={16} />
          )}
        </button>
      </div>
    </form>
  )
}
