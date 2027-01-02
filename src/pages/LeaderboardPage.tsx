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
import { Icon, SportIcon } from '../components/icons'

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
    tone === 'nemesis'
      ? 'bg-lose-pale text-lose-ink'
      : 'bg-gold-soft text-gold-ink'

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
        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${toneClass}`}
      >
        {label}
      </button>
      {open ? (
        <span
          role="tooltip"
          id={tooltipId}
          className="absolute left-1/2 top-full z-20 mt-1 w-52 -translate-x-1/2 rounded-xl bg-brand px-2.5 py-2 text-xs font-semibold text-white shadow-lg"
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
          className={`inline-flex h-4 w-4 items-center justify-center rounded text-[10px] font-bold ${
            result === 'W'
              ? 'bg-win-soft text-win-ink'
              : 'bg-lose-pale text-lose-ink'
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
  const { me, refresh } = useAuth()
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
        <p role="status" className="text-sm text-muted">
          Loading the leaderboard…
        </p>
      </main>
    )
  }

  if (state.status === 'error' && !state.group) {
    return (
      <main className="mx-auto flex max-w-md flex-col items-start gap-3 px-4 py-8">
        <p role="alert" className="text-sm text-lose-ink">
          {state.message}
        </p>
        <Link
          to="/groups"
          className="text-sm underline transition-colors hover:text-ink"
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
    <main className="mx-auto max-w-md space-y-4 px-4 py-6">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-extrabold text-muted">
            {group.name}
          </span>
          <Link
            to="/groups"
            className="inline-flex items-center gap-1 text-xs font-extrabold text-brand-ink"
          >
            <Icon name="arrowLeft" size={13} />
            Back to groups
          </Link>
        </div>
        <h1 className="font-display text-[26px] leading-tight font-bold tracking-tight text-ink">
          Leaderboard
        </h1>
        <GroupSubNav groupID={group.id} role={group.role} />
      </div>

      <div className="space-y-2.5">
        <div className="grid grid-cols-2 gap-2">
          {enabledSports.map((option) => {
            const selected = selectedSport === option
            const foos = option === 'foosball'
            return (
              <button
                key={option}
                type="button"
                aria-pressed={selected}
                onClick={() => select(option, selectedFormat)}
                className={`flex items-center justify-center gap-1.5 rounded-[14px] border-2 px-3 py-2.5 text-[13px] font-extrabold transition ${
                  foos
                    ? selected
                      ? 'border-foos-strong bg-foos-soft text-foos-ink'
                      : 'border-line-strong bg-white text-muted hover:bg-sand'
                    : selected
                      ? 'border-tt bg-tt-soft text-tt-ink'
                      : 'border-line-strong bg-white text-muted hover:bg-sand'
                }`}
              >
                <SportIcon sport={option} size={18} />
                {SPORT_LABELS[option]}
              </button>
            )
          })}
        </div>
        <div className="flex gap-1 rounded-[14px] bg-neutral-soft p-1">
          {FORMATS.map((option) => {
            const selected = selectedFormat === option
            return (
              <button
                key={option}
                type="button"
                aria-pressed={selected}
                onClick={() => select(selectedSport, option)}
                className={`flex-1 rounded-[11px] px-3 py-2 text-[12.5px] font-extrabold transition ${
                  selected
                    ? 'bg-white text-brand-ink shadow-[0_1px_2px_rgba(30,27,75,0.1)]'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {FORMAT_LABELS[option]}
              </button>
            )
          })}
        </div>
      </div>

      {state.status === 'loading' ? (
        <p role="status" className="text-sm font-semibold text-muted">
          Loading the leaderboard…
        </p>
      ) : state.status === 'error' ? (
        <div className="space-y-2 rounded-2xl border border-lose-border bg-lose-pale p-3">
          <p role="alert" className="text-sm font-bold text-lose-ink">
            {state.message}
          </p>
          <button
            type="button"
            onClick={() => setReloadNonce((value) => value + 1)}
            className="rounded-xl border-[1.5px] border-line-strong bg-white px-3 py-1.5 text-sm font-bold text-ink shadow-[0_2px_0_#EAE2D3] transition enabled:hover:bg-sand"
          >
            Try again
          </button>
        </div>
      ) : state.board.entries.length === 0 ? (
        <p className="rounded-2xl border-[1.5px] border-line bg-white px-4 py-4 text-sm font-semibold text-muted">
          Nobody has 5 agreed rated matches in {SPORT_LABELS[selectedSport]} ·{' '}
          {FORMAT_LABELS[selectedFormat]} yet.
        </p>
      ) : (
        <ol className="space-y-2.5">
          {state.board.entries.map((entry) => {
            const nemesis =
              state.rivalries.nemesis?.user_id === entry.user_id
                ? state.rivalries.nemesis
                : null
            const rival = state.rivalries.rivals.find(
              (item) => item.user_id === entry.user_id,
            )
            const isMe = me?.id === entry.user_id
            const top = entry.rank <= 3

            return (
              <li
                key={entry.user_id}
                className={`space-y-2 rounded-[18px] border-[1.5px] px-3.5 py-3 ${
                  entry.rank === 1
                    ? 'border-gold-border bg-[#FFFBF0]'
                    : isMe
                      ? 'border-brand-border bg-[#FCFBFF]'
                      : 'border-line bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black tabular-nums ${
                        entry.rank === 1
                          ? 'bg-gold text-ink'
                          : entry.rank === 2
                            ? 'bg-[#E7E5E4] text-ink'
                            : entry.rank === 3
                              ? 'bg-[#FED7AA] text-[#9A3412]'
                              : 'text-muted'
                      }`}
                    >
                      {entry.rank === 1 ? (
                        <Icon name="trophySolid" size={14} />
                      ) : (
                        entry.rank
                      )}
                    </span>
                    {entry.avatar ? (
                      <img
                        src={entry.avatar}
                        alt=""
                        className="h-9 w-9 rounded-full border-2 border-white object-cover shadow-sm"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-white bg-brand-soft text-xs font-black text-brand-ink"
                      >
                        {initials(entry.name)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Link
                          to={`/profile/${entry.user_id}`}
                          className="block truncate text-sm font-extrabold text-ink underline-offset-2 hover:underline"
                        >
                          {entry.name}
                        </Link>
                        {isMe ? (
                          <span className="rounded-full bg-brand px-1.5 py-0.5 text-[9px] leading-none font-black text-white">
                            You
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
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
                    <p
                      className={`font-display text-lg leading-none font-bold tabular-nums ${
                        top ? 'text-ink' : 'text-ink'
                      }`}
                    >
                      {entry.rating}
                    </p>
                    <p className="mt-1 text-[10.5px] font-bold text-muted">
                      {entry.matches_played} played · {entry.wins}W
                    </p>
                    <p className="text-[10.5px] font-bold text-muted">
                      {Math.round(entry.win_rate * 100)}% win rate
                    </p>
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      )}

      <p className="px-2 text-center text-[11px] font-bold text-muted">
        Ranked after 5 agreed rated matches · Friendly matches don&apos;t count
      </p>
    </main>
  )
}
