import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ApiError } from '../api/client'
import { getGroup, listGroups } from '../api/groups'
import { createGroupMatch } from '../api/matches'
import type { GroupDetail, MatchFormat, Sport } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { SelectMenu } from '../components/SelectMenu'
import { FORMAT_LABELS, SPORT_LABELS } from '../components/MatchList'

const SPORTS: Sport[] = ['foosball', 'table_tennis']

const BEST_OF_OPTIONS: Record<Sport, number[]> = {
  foosball: [1, 3, 5, 7, 9],
  table_tennis: [1, 3, 5, 7, 9, 11],
}

function canCreateInGroup(group: GroupDetail): boolean {
  if (group.settings.match_creation === 'members') {
    return true
  }
  return group.role === 'owner' || group.role === 'admin'
}

function firstEnabledSport(group: GroupDetail): Sport | null {
  return SPORTS.find((sport) => group.settings.sports[sport].enabled) ?? null
}

export function CreateMatch() {
  const { refresh } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const requestedGroup = searchParams.get('group') ?? ''

  const [groups, setGroups] = useState<GroupDetail[] | null>(null)
  const [groupsError, setGroupsError] = useState<string | null>(null)
  const [target, setTarget] = useState('')
  const [sport, setSport] = useState<Sport>('foosball')
  const sportRef = useRef<Sport>('foosball')
  const [format, setFormat] = useState<MatchFormat>('singles')
  const [bestOf, setBestOf] = useState(1)
  const [friendly, setFriendly] = useState(false)
  const [creating, setCreating] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    async function load() {
      try {
        const summaries = await listGroups()
        const details = await Promise.all(
          summaries.map((summary) => getGroup(summary.id)),
        )
        if (!active) return
        const eligible = details.filter(canCreateInGroup)
        setGroups(eligible)

        const requested = eligible.find((group) => group.id === requestedGroup)
        const chosen =
          requested ?? (eligible.length === 1 ? eligible[0] : undefined)
        if (chosen) {
          setTarget(chosen.id)
          const nextSport = firstEnabledSport(chosen) ?? sportRef.current
          sportRef.current = nextSport
          setSport(nextSport)
          const setting = chosen.settings.sports[nextSport].best_of
          setBestOf(typeof setting === 'number' ? setting : 1)
        }
      } catch (caught) {
        if (!active) return
        if (caught instanceof ApiError && caught.status === 401) {
          void refresh()
          return
        }
        setGroups([])
        setGroupsError(
          caught instanceof Error
            ? caught.message
            : 'Could not load your groups.',
        )
      }
    }

    void load()

    return () => {
      active = false
    }
  }, [refresh, requestedGroup])

  const selectedGroup = groups?.find((group) => group.id === target) ?? null

  const availableSports = selectedGroup
    ? SPORTS.filter((item) => selectedGroup.settings.sports[item].enabled)
    : SPORTS
  const sportSetting = selectedGroup?.settings.sports[sport]
  const fixedBestOf =
    sportSetting && typeof sportSetting.best_of === 'number'
      ? sportSetting.best_of
      : null
  const canSubmit =
    selectedGroup !== null && availableSports.includes(sport) && !creating

  function selectTarget(nextID: string) {
    setTarget(nextID)
    setSubmitError(null)
    const group = groups?.find((item) => item.id === nextID)
    if (!group) return
    const nextSport = group.settings.sports[sportRef.current].enabled
      ? sportRef.current
      : (firstEnabledSport(group) ?? sportRef.current)
    sportRef.current = nextSport
    setSport(nextSport)
    const setting = group.settings.sports[nextSport].best_of
    setBestOf(typeof setting === 'number' ? setting : 1)
  }

  function selectSport(next: Sport) {
    sportRef.current = next
    setSport(next)
    const setting = selectedGroup?.settings.sports[next].best_of
    setBestOf(typeof setting === 'number' ? setting : 1)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSubmit || !selectedGroup) {
      return
    }

    setCreating(true)
    setSubmitError(null)

    try {
      const created = await createGroupMatch(selectedGroup.id, {
        sport,
        format,
        best_of: fixedBestOf ?? bestOf,
        friendly,
      })
      navigate(`/matches/${created.id}`, { replace: true })
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return
      }

      setSubmitError(
        caught instanceof Error
          ? caught.message
          : 'Could not create the match. Try again.',
      )
    } finally {
      setCreating(false)
    }
  }

  return (
    <main className="mx-auto max-w-md space-y-6 px-4 py-6">
      <div>
        <Link
          to="/"
          className="text-sm text-slate-600 underline transition-colors hover:text-slate-900"
        >
          Back to home
        </Link>
      </div>

      <header className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">New match</h1>
        <p className="text-sm text-slate-600">
          You start on Team A. Share the match link to fill the remaining open
          slots.
        </p>
      </header>

      {groupsError ? (
        <p role="alert" className="text-sm text-red-600">
          {groupsError}
        </p>
      ) : null}

      {groups === null && !groupsError ? (
        <p role="status" className="text-sm text-slate-500">
          Loading your groups…
        </p>
      ) : null}

      {groups !== null && groups.length === 0 && !groupsError ? (
        <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-600">
            You can&apos;t create a match in any of your groups right now. You
            need to be a group member when a group allows match creation, or an
            owner/admin when only admins can create matches.
          </p>
          <div className="flex flex-wrap gap-3 text-sm">
            <Link
              to="/groups"
              className="rounded-lg border border-slate-300 px-3 py-2 font-medium text-slate-900 transition-colors hover:bg-slate-50"
            >
              Your groups
            </Link>
            <Link
              to="/groups/new"
              className="rounded-lg bg-slate-900 px-3 py-2 font-medium text-white transition-colors hover:bg-slate-800"
            >
              Create group
            </Link>
          </div>
        </section>
      ) : null}

      {groups !== null && groups.length > 0 ? (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1">
            <label htmlFor="match-target" className="text-sm text-slate-700">
              Group
            </label>
            <SelectMenu
              id="match-target"
              value={target}
              disabled={creating}
              onChange={selectTarget}
              options={groups.map((group) => ({
                value: group.id,
                label: group.name,
              }))}
            />
            <p className="text-xs text-slate-500">
              Group matches count for that group&apos;s leaderboard and are open
              to its members.
            </p>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm text-slate-700">Sport</legend>
            <div className="grid grid-cols-2 gap-2">
              {SPORTS.map((option) => {
                const enabled = availableSports.includes(option)
                const selected = sport === option
                return (
                  <button
                    key={option}
                    type="button"
                    disabled={!enabled || creating}
                    aria-pressed={selected}
                    onClick={() => selectSport(option)}
                    className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                      selected
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-300 bg-white text-slate-900 enabled:hover:bg-slate-50'
                    }`}
                  >
                    {SPORT_LABELS[option]}
                  </button>
                )
              })}
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-sm text-slate-700">Format</legend>
            <div className="grid grid-cols-2 gap-2">
              {(['singles', 'doubles'] as MatchFormat[]).map((option) => {
                const selected = format === option
                return (
                  <button
                    key={option}
                    type="button"
                    disabled={creating}
                    aria-pressed={selected}
                    onClick={() => setFormat(option)}
                    className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors disabled:opacity-40 ${
                      selected
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-300 bg-white text-slate-900 enabled:hover:bg-slate-50'
                    }`}
                  >
                    {FORMAT_LABELS[option]}
                  </button>
                )
              })}
            </div>
          </fieldset>

          <div className="space-y-1">
            <label htmlFor="match-best-of" className="text-sm text-slate-700">
              Best of
            </label>
            {fixedBestOf !== null ? (
              <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                Best of {fixedBestOf} (fixed by the group)
              </p>
            ) : (
              <SelectMenu
                id="match-best-of"
                value={String(bestOf)}
                disabled={creating}
                onChange={(value) => setBestOf(Number(value))}
                options={BEST_OF_OPTIONS[sport].map((value) => ({
                  value: String(value),
                  label: String(value),
                }))}
              />
            )}
          </div>

          <label className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-3">
            <span className="space-y-0.5">
              <span className="block text-sm font-medium text-slate-900">
                Friendly match
              </span>
              <span className="block text-xs text-slate-500">
                Counts for XP, streaks and achievements, but not group ratings.
              </span>
            </span>
            <input
              type="checkbox"
              role="switch"
              aria-label="Friendly match"
              checked={friendly}
              disabled={creating}
              onChange={(event) => setFriendly(event.target.checked)}
              className="mt-1 h-5 w-9 shrink-0 accent-slate-900"
            />
          </label>

          {submitError ? (
            <p role="alert" className="text-sm text-red-600">
              {submitError}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={!canSubmit}
            className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors enabled:hover:bg-slate-800 disabled:opacity-50"
          >
            {creating ? 'Creating match…' : 'Create match'}
          </button>
        </form>
      ) : null}
    </main>
  )
}
