import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ApiError } from '../api/client'
import { getGroup, listGroups } from '../api/groups'
import { createGroupMatch } from '../api/matches'
import type { GroupDetail, MatchFormat, Sport } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { SelectMenu } from '../components/SelectMenu'
import { FORMAT_LABELS, SPORT_LABELS } from '../components/MatchList'
import { Icon, SportIcon } from '../components/icons'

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
    <main className="mx-auto max-w-md space-y-4 px-4 py-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1 text-xs font-extrabold text-brand-ink"
      >
        <Icon name="arrowLeft" size={13} />
        Back to home
      </Link>

      <header className="space-y-1">
        <h1 className="font-display text-[26px] leading-tight font-bold tracking-tight text-ink">
          New match
        </h1>
        <p className="text-sm font-semibold text-muted">
          Set the table — you&apos;ll start on{' '}
          <b className="text-brand-ink">Team A</b>.
        </p>
      </header>

      {groupsError ? (
        <p
          role="alert"
          className="rounded-xl border border-lose-border bg-lose-pale px-3 py-2 text-sm font-bold text-lose-ink"
        >
          {groupsError}
        </p>
      ) : null}

      {groups === null && !groupsError ? (
        <p role="status" className="text-sm font-semibold text-muted">
          Loading your groups…
        </p>
      ) : null}

      {groups !== null && groups.length === 0 && !groupsError ? (
        <section className="space-y-3 rounded-[22px] border-[1.5px] border-line bg-white p-4 shadow-[0_2px_0_rgba(30,27,75,0.03)]">
          <p className="text-sm font-semibold text-muted">
            You can&apos;t create a match in any of your groups right now. You
            need to be a group member when a group allows match creation, or an
            owner/admin when only admins can create matches.
          </p>
          <div className="flex flex-wrap gap-2.5 text-sm">
            <Link
              to="/groups"
              className="inline-flex h-9 items-center rounded-xl border-[1.5px] border-line-strong bg-white px-3 font-extrabold text-ink shadow-[0_2px_0_#EAE2D3] transition hover:bg-sand"
            >
              Your groups
            </Link>
            <Link
              to="/groups/new"
              className="inline-flex h-9 items-center rounded-xl bg-brand px-3 font-extrabold text-white shadow-[0_2px_0_#3730A3] transition hover:bg-brand-dark"
            >
              Create group
            </Link>
          </div>
        </section>
      ) : null}

      {groups !== null && groups.length > 0 ? (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label
              htmlFor="match-target"
              className="text-xs font-extrabold text-ink"
            >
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
            <p className="text-[11px] font-bold text-muted">
              Counts for this group&apos;s leaderboard · open to its members
            </p>
          </div>

          <fieldset className="space-y-1.5">
            <legend className="text-xs font-extrabold text-ink">Sport</legend>
            <div className="grid grid-cols-2 gap-2">
              {SPORTS.map((option) => {
                const enabled = availableSports.includes(option)
                const selected = sport === option
                const foos = option === 'foosball'
                return (
                  <button
                    key={option}
                    type="button"
                    disabled={!enabled || creating}
                    aria-pressed={selected}
                    onClick={() => selectSport(option)}
                    className={`flex items-center justify-center gap-1.5 rounded-[15px] border-2 px-3 py-2.5 text-[13.5px] font-extrabold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      selected
                        ? foos
                          ? 'border-foos-strong bg-foos-soft text-foos-ink'
                          : 'border-tt bg-tt-soft text-tt-ink'
                        : 'border-line-strong bg-white text-muted enabled:hover:bg-sand'
                    }`}
                  >
                    <SportIcon sport={option} size={19} />
                    {SPORT_LABELS[option]}
                  </button>
                )
              })}
            </div>
          </fieldset>

          <fieldset className="space-y-1.5">
            <legend className="text-xs font-extrabold text-ink">Format</legend>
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
                    className={`flex items-center justify-center gap-1.5 rounded-[15px] border-2 px-3 py-2.5 text-[13.5px] font-extrabold transition disabled:opacity-40 ${
                      selected
                        ? 'border-brand bg-brand-soft text-brand-ink'
                        : 'border-line-strong bg-white text-ink enabled:hover:bg-sand'
                    }`}
                  >
                    <Icon
                      name={option === 'singles' ? 'user' : 'users'}
                      size={17}
                    />
                    {FORMAT_LABELS[option]}
                  </button>
                )
              })}
            </div>
          </fieldset>

          <div className="space-y-1">
            <label
              htmlFor="match-best-of"
              className="text-xs font-extrabold text-ink"
            >
              Best of
            </label>
            {fixedBestOf !== null ? (
              <p className="rounded-xl border border-line bg-neutral-soft px-3 py-2 text-sm font-bold text-ink">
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

          <label className="flex items-center justify-between gap-3 rounded-2xl border-[1.5px] border-violet-border bg-violet-soft px-3.5 py-3">
            <span className="flex items-start gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[11px] bg-white text-violet-brand">
                <Icon name="heart" size={17} />
              </span>
              <span className="space-y-0.5">
                <span className="block text-[13px] font-extrabold text-ink">
                  Friendly match
                </span>
                <span className="block text-[11px] font-bold text-violet-ink">
                  Counts for XP &amp; streaks, not ratings
                </span>
              </span>
            </span>
            <input
              type="checkbox"
              role="switch"
              aria-label="Friendly match"
              checked={friendly}
              disabled={creating}
              onChange={(event) => setFriendly(event.target.checked)}
              className="mt-0.5 h-5 w-9 shrink-0 accent-violet-brand"
            />
          </label>

          {submitError ? (
            <p
              role="alert"
              className="rounded-xl border border-lose-border bg-lose-pale px-3 py-2 text-sm font-bold text-lose-ink"
            >
              {submitError}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={!canSubmit}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand px-4 text-[15px] font-extrabold text-white shadow-[0_3px_0_#3730A3] transition enabled:hover:bg-brand-dark enabled:active:translate-y-0.5 enabled:active:shadow-none disabled:opacity-50"
          >
            <Icon name="plus" size={18} />
            {creating ? 'Creating match…' : 'Create match'}
          </button>
        </form>
      ) : null}
    </main>
  )
}
