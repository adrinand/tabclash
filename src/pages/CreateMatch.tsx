import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ApiError } from '../api/client'
import { getGroup, listGroups } from '../api/groups'
import { createGeneralMatch, createGroupMatch } from '../api/matches'
import type {
  GroupDetail,
  GroupSummary,
  MatchFormat,
  Sport,
} from '../api/types'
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
  const initialTarget = searchParams.get('group') || 'general'

  const [groups, setGroups] = useState<GroupSummary[] | null>(null)
  const [groupsError, setGroupsError] = useState<string | null>(null)
  const [target, setTarget] = useState(initialTarget)
  const [groupDetail, setGroupDetail] = useState<GroupDetail | null>(null)
  const [groupLoading, setGroupLoading] = useState(initialTarget !== 'general')
  const [groupError, setGroupError] = useState<string | null>(null)
  const [sport, setSport] = useState<Sport>('foosball')
  const sportRef = useRef<Sport>('foosball')
  const [format, setFormat] = useState<MatchFormat>('singles')
  const [bestOf, setBestOf] = useState(1)
  const [creating, setCreating] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    listGroups().then(
      (items) => {
        if (active) setGroups(items)
      },
      (caught: unknown) => {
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
      },
    )

    return () => {
      active = false
    }
  }, [refresh])

  useEffect(() => {
    if (target === 'general') {
      return
    }

    let active = true

    getGroup(target).then(
      (group) => {
        if (!active) return

        const currentSport = sportRef.current
        const nextSport = group.settings.sports[currentSport].enabled
          ? currentSport
          : (firstEnabledSport(group) ?? currentSport)
        const setting = group.settings.sports[nextSport].best_of

        sportRef.current = nextSport
        setSport(nextSport)
        setBestOf(typeof setting === 'number' ? setting : 1)
        setGroupDetail(group)
        setGroupLoading(false)
      },
      (caught: unknown) => {
        if (!active) return

        if (caught instanceof ApiError && caught.status === 401) {
          void refresh()
          return
        }

        setGroupDetail(null)
        setGroupLoading(false)
        setGroupError(
          caught instanceof ApiError && caught.status === 404
            ? "This group doesn't exist, or you're not a member."
            : caught instanceof Error
              ? caught.message
              : 'Could not load the group.',
        )
      },
    )

    return () => {
      active = false
    }
  }, [target, refresh])

  function selectTarget(next: string) {
    setTarget(next)
    setGroupDetail(null)
    setGroupError(null)

    if (next === 'general') {
      setGroupLoading(false)
      setBestOf(1)
    } else {
      setGroupLoading(true)
    }
  }

  function selectSport(next: Sport) {
    sportRef.current = next
    setSport(next)
    const setting = groupDetail?.settings.sports[next].best_of
    setBestOf(typeof setting === 'number' ? setting : 1)
  }

  const availableSports = groupDetail
    ? SPORTS.filter((item) => groupDetail.settings.sports[item].enabled)
    : SPORTS
  const sportSetting = groupDetail?.settings.sports[sport]
  const fixedBestOf =
    sportSetting && typeof sportSetting.best_of === 'number'
      ? sportSetting.best_of
      : null
  const matchCreationAllowed =
    target === 'general' || (groupDetail ? canCreateInGroup(groupDetail) : true)
  const formReady =
    groups !== null &&
    groupsError === null &&
    (target === 'general' ||
      (!groupLoading && groupDetail !== null && groupError === null))
  const canSubmit =
    formReady &&
    matchCreationAllowed &&
    availableSports.includes(sport) &&
    !creating

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSubmit) {
      return
    }

    setCreating(true)
    setSubmitError(null)

    try {
      const input = {
        sport,
        format,
        best_of: fixedBestOf ?? bestOf,
      }
      const created =
        target === 'general'
          ? await createGeneralMatch(input)
          : await createGroupMatch(target, input)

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

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-1">
          <label htmlFor="match-target" className="text-sm text-slate-700">
            Match
          </label>
          <SelectMenu
            id="match-target"
            value={target}
            disabled={groups === null || creating}
            onChange={selectTarget}
            options={[
              { value: 'general', label: 'General match' },
              ...(groups ?? []).map((group) => ({
                value: group.id,
                label: group.name,
              })),
            ]}
          />
          <p className="text-xs text-slate-500">
            General matches count only for the general board. Group matches
            count for that group and are open to its members.
          </p>
        </div>

        {groupsError ? (
          <p role="alert" className="text-sm text-red-600">
            {groupsError}
          </p>
        ) : null}

        {groupLoading ? (
          <p role="status" className="text-sm text-slate-500">
            Loading group settings…
          </p>
        ) : null}

        {groupError ? (
          <p role="alert" className="text-sm text-red-600">
            {groupError}
          </p>
        ) : null}

        {target !== 'general' &&
        !groupLoading &&
        groupDetail &&
        !matchCreationAllowed ? (
          <p
            role="alert"
            className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900"
          >
            Only this group&apos;s admins and owner can create matches.
          </p>
        ) : null}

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
              disabled={!formReady || creating}
              onChange={(value) => setBestOf(Number(value))}
              options={BEST_OF_OPTIONS[sport].map((value) => ({
                value: String(value),
                label: String(value),
              }))}
            />
          )}
        </div>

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
    </main>
  )
}
