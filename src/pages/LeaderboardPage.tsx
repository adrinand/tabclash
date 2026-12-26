import { useEffect, useId, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { ApiError } from '../api/client'
import { getGroup } from '../api/groups'
import { getLeaderboard, getRivalries } from '../api/ratings'
import type {
  GroupDetail,
  Leaderboard,
  MatchFormat,
  Rivalries,
  Sport,
} from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { GroupSubNav } from '../components/GroupSubNav'
import { FORMAT_LABELS, SPORT_LABELS } from '../components/MatchList'

const SPORTS: Sport[] = ['foosball', 'table_tennis']
const FORMATS: MatchFormat[] = ['singles', 'doubles']

function parseSport(value: string | null, group: GroupDetail): Sport {
  const enabled = SPORTS.filter((sport) => group.settings.sports[sport].enabled)
  if (value && enabled.includes(value as Sport)) {
    return value as Sport
  }
  return enabled[0] ?? 'foosball'
}

function parseFormat(value: string | null): MatchFormat {
  return value === 'doubles' ? 'doubles' : 'singles'
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  const first = parts[0]?.charAt(0) ?? ''
  const last = parts.length > 1 ? (parts.at(-1)?.charAt(0) ?? '') : ''
  return `${first}${last}`.toUpperCase()
}

function BadgeTooltip({
  label,
  tooltip,
  tone,
}: {
  label: string
  tooltip: string
  tone: 'rival' | 'nemesis'
}) {
  const [open, setOpen] = useState(false)
  const tooltipId = useId()
  const toneClass =
    tone === 'nemesis' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800'

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-describedby={open ? tooltipId : undefined}
        aria-expanded={open}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setOpen(false)
        }}
        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${toneClass}`}
      >
        {label}
      </button>
      {open ? (
        <span
          role="tooltip"
          id={tooltipId}
          className="absolute left-1/2 top-full z-20 mt-1 w-52 -translate-x-1/2 rounded-lg bg-slate-900 px-2.5 py-2 text-xs font-normal text-white shadow-lg"
        >
          {tooltip}
        </span>
      ) : null}
    </span>
  )
}

function RecentForm({ form }: { form: string }) {
  if (!form) return null
  return (
    <span className="inline-flex gap-0.5" aria-label={`Recent form ${form}`}>
      {form.split('').map((result, index) => (
        <span
          key={`${result}-${index}`}
          className={`inline-flex h-4 w-4 items-center justify-center rounded text-[10px] font-semibold ${
            result === 'W'
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-red-50 text-red-700'
          }`}
        >
          {result}
        </span>
      ))}
    </span>
  )
}

type State =
  | { status: 'loading'; group: GroupDetail | null }
  | {
      status: 'loaded'
      group: GroupDetail
      board: Leaderboard
      rivalries: Rivalries
    }
  | { status: 'error'; group: GroupDetail | null; message: string }

export function LeaderboardPage() {
  const { id = '' } = useParams()
  const [searchParams] = useSearchParams()
  return (
    <LeaderboardView key={`${id}:${searchParams.toString()}`} groupID={id} />
  )
}

function LeaderboardView({ groupID }: { groupID: string }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const { refresh } = useAuth()
  const [state, setState] = useState<State>({
    status: 'loading',
    group: null,
  })
  const [reloadNonce, setReloadNonce] = useState(0)

  useEffect(() => {
    let active = true

    getGroup(groupID).then(
      async (group) => {
        if (!active) return
        const sport = parseSport(searchParams.get('sport'), group)
        const format = parseFormat(searchParams.get('format'))
        try {
          const [board, rivalries] = await Promise.all([
            getLeaderboard({ groupID: group.id, sport, format }),
            getRivalries({ groupID: group.id, sport, format }),
          ])
          if (!active) return
          setState({ status: 'loaded', group, board, rivalries })
        } catch (caught) {
          if (!active) return
          if (caught instanceof ApiError && caught.status === 401) {
            void refresh()
            return
          }
          setState({
            status: 'error',
            group,
            message:
              caught instanceof Error
                ? caught.message
                : 'Could not load the leaderboard.',
          })
        }
      },
      (caught: unknown) => {
        if (!active) return
        if (caught instanceof ApiError && caught.status === 401) {
          void refresh()
          return
        }
        setState({
          status: 'error',
          group: null,
          message:
            caught instanceof ApiError && caught.status === 404
              ? "This group doesn't exist, or you're not a member."
              : caught instanceof Error
                ? caught.message
                : 'Could not load this group.',
        })
      },
    )

    return () => {
      active = false
    }
  }, [groupID, refresh, reloadNonce, searchParams])

  if (state.status === 'loading' && !state.group) {
    return (
      <main className="mx-auto max-w-md px-4 py-8">
        <p role="status" className="text-sm text-slate-500">
          Loading the leaderboard…
        </p>
      </main>
    )
  }

  if (state.status === 'error' && !state.group) {
    return (
      <main className="mx-auto flex max-w-md flex-col items-start gap-3 px-4 py-8">
        <p role="alert" className="text-sm text-red-600">
          {state.message}
        </p>
        <Link
          to="/groups"
          className="text-sm underline transition-colors hover:text-slate-900"
        >
          Back to your groups
        </Link>
      </main>
    )
  }

  const group = state.group
  if (!group) return null

  const enabledSports = SPORTS.filter(
    (sport) => group.settings.sports[sport].enabled,
  )
  const selectedSport = parseSport(searchParams.get('sport'), group)
  const selectedFormat = parseFormat(searchParams.get('format'))

  function select(nextSport: Sport, nextFormat: MatchFormat) {
    setSearchParams({ sport: nextSport, format: nextFormat })
  }

  return (
    <main className="mx-auto max-w-md space-y-5 px-4 py-6">
      <div>
        <Link
          to="/groups"
          className="text-sm text-slate-600 underline transition-colors hover:text-slate-900"
        >
          Back to groups
        </Link>
      </div>

      <header className="space-y-2">
        <h1 className="text-xl font-semibold tracking-tight">{group.name}</h1>
        <GroupSubNav groupID={group.id} role={group.role} />
      </header>

      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          {enabledSports.map((option) => {
            const selected = selectedSport === option
            return (
              <button
                key={option}
                type="button"
                aria-pressed={selected}
                onClick={() => select(option, selectedFormat)}
                className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                  selected
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-300 bg-white text-slate-900 hover:bg-slate-50'
                }`}
              >
                {SPORT_LABELS[option]}
              </button>
            )
          })}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {FORMATS.map((option) => {
            const selected = selectedFormat === option
            return (
              <button
                key={option}
                type="button"
                aria-pressed={selected}
                onClick={() => select(selectedSport, option)}
                className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                  selected
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-300 bg-white text-slate-900 hover:bg-slate-50'
                }`}
              >
                {FORMAT_LABELS[option]}
              </button>
            )
          })}
        </div>
        <p className="text-xs text-slate-500">
          Ranked after 5 agreed rated matches. Friendly matches don&apos;t
          count.
        </p>
      </div>

      {state.status === 'loading' ? (
        <p role="status" className="text-sm text-slate-500">
          Loading the leaderboard…
        </p>
      ) : state.status === 'error' ? (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-red-600">
            {state.message}
          </p>
          <button
            type="button"
            onClick={() => setReloadNonce((value) => value + 1)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50"
          >
            Try again
          </button>
        </div>
      ) : state.board.entries.length === 0 ? (
        <p className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500">
          Nobody has 5 agreed rated matches in {SPORT_LABELS[selectedSport]} ·{' '}
          {FORMAT_LABELS[selectedFormat]} yet.
        </p>
      ) : (
        <ol className="space-y-2">
          {state.board.entries.map((entry) => {
            const nemesis =
              state.rivalries.nemesis?.user_id === entry.user_id
                ? state.rivalries.nemesis
                : null
            const rival = state.rivalries.rivals.find(
              (item) => item.user_id === entry.user_id,
            )

            return (
              <li
                key={entry.user_id}
                className="space-y-2 rounded-lg border border-slate-200 bg-white px-4 py-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-5 shrink-0 text-center text-sm font-semibold tabular-nums text-slate-500">
                      {entry.rank}
                    </span>
                    {entry.avatar ? (
                      <img
                        src={entry.avatar}
                        alt=""
                        className="h-9 w-9 rounded-full object-cover"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700"
                      >
                        {initials(entry.name)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <Link
                        to={`/profile/${entry.user_id}`}
                        className="block truncate text-sm font-medium text-slate-900 underline-offset-2 hover:underline"
                      >
                        {entry.name}
                      </Link>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                        {nemesis ? (
                          <BadgeTooltip
                            label="Nemesis"
                            tone="nemesis"
                            tooltip={`Nemesis — you’ve lost ${nemesis.losses} of your ${nemesis.meetings} meetings with them.`}
                          />
                        ) : rival ? (
                          <BadgeTooltip
                            label="Rival"
                            tone="rival"
                            tooltip={`Rival — you’ve met ${rival.meetings} ${rival.meetings === 1 ? 'time' : 'times'}, going ${rival.wins}–${rival.losses}.`}
                          />
                        ) : null}
                        <RecentForm form={entry.recent_form} />
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-base font-semibold tabular-nums text-slate-900">
                      {entry.rating}
                    </p>
                    <p className="text-xs text-slate-500">
                      {entry.matches_played} played · {entry.wins}W
                    </p>
                    <p className="text-xs text-slate-500">
                      {Math.round(entry.win_rate * 100)}% win rate
                    </p>
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </main>
  )
}
