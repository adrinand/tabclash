import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../api/client'
import { getStreak, getXP } from '../api/engagement'
import type { Streak, XPProgress } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { Icon } from '../components/icons'

type State =
  | { status: 'loading' }
  | { status: 'loaded'; streak: Streak; xp: XPProgress }
  | { status: 'error'; message: string }

export function Home() {
  const { me, refresh } = useAuth()
  const [state, setState] = useState<State>({ status: 'loading' })

  const load = useCallback(async () => {
    try {
      const [streak, xp] = await Promise.all([getStreak(), getXP()])
      setState({ status: 'loaded', streak, xp })
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return
      }
      setState({
        status: 'error',
        message:
          caught instanceof Error
            ? caught.message
            : 'Could not load your progress.',
      })
    }
  }, [refresh])

  useEffect(() => {
    let active = true

    Promise.all([getStreak(), getXP()]).then(
      ([streak, xp]) => {
        if (active) setState({ status: 'loaded', streak, xp })
      },
      (caught: unknown) => {
        if (!active) return
        if (caught instanceof ApiError && caught.status === 401) {
          void refresh()
          return
        }
        setState({
          status: 'error',
          message:
            caught instanceof Error
              ? caught.message
              : 'Could not load your progress.',
        })
      },
    )

    return () => {
      active = false
    }
  }, [refresh])

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-6">
      <header className="space-y-1">
        <h1 className="font-display text-[26px] leading-tight font-bold tracking-tight text-ink">
          {me?.name ? `Hi, ${me.name}` : 'Home'}
        </h1>
        <p className="text-sm font-semibold text-muted">
          Ready for a lunch-break rematch?
        </p>
      </header>

      <Link
        to="/matches/new"
        className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-brand px-4 text-[15px] font-extrabold text-white shadow-[0_3px_0_#3730A3] transition hover:bg-brand-dark active:translate-y-0.5 active:shadow-none"
      >
        <Icon name="plus" size={18} />
        New match
      </Link>

      {state.status === 'loading' ? (
        <p role="status" className="text-sm font-semibold text-muted">
          Loading your progress…
        </p>
      ) : state.status === 'error' ? (
        <div className="space-y-2 rounded-2xl border border-lose-border bg-lose-pale p-4">
          <p role="alert" className="text-sm font-bold text-lose-ink">
            {state.message}
          </p>
          <button
            type="button"
            onClick={() => {
              setState({ status: 'loading' })
              void load()
            }}
            className="rounded-xl border-[1.5px] border-line-strong bg-white px-3 py-1.5 text-sm font-bold text-ink shadow-[0_2px_0_#EAE2D3] transition enabled:hover:bg-sand"
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          <section
            aria-labelledby="streak-heading"
            className="space-y-3 rounded-[22px] border-[1.5px] border-gold-border bg-[#FFF6E5] p-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-[11px] bg-foos-soft text-foos-strong">
                  <Icon name="flameSolid" size={19} />
                </span>
                <h2
                  id="streak-heading"
                  className="font-display text-[17px] font-semibold text-ink"
                >
                  Weekly streak
                </h2>
              </div>
              <span className="rounded-full border border-gold-border bg-white px-2.5 py-1 text-[11px] font-extrabold text-gold-ink">
                Longest: {state.streak.longest_streak}
              </span>
            </div>

            <div className="flex items-baseline gap-2">
              <p className="font-display text-[44px] leading-none font-bold tabular-nums text-ink">
                {state.streak.current_streak}
              </p>
              <span className="text-[15px] font-extrabold text-muted">
                {state.streak.current_streak === 1
                  ? 'week on fire'
                  : 'weeks on fire'}
              </span>
            </div>

            <div className="flex gap-1.5" aria-hidden="true">
              {Array.from({
                length: Math.min(Math.max(state.streak.current_streak, 0), 5),
              }).map((_, index) => (
                <span
                  key={index}
                  className="flex h-7 flex-1 items-center justify-center gap-1 rounded-[10px] bg-gold text-[11px] font-black text-ink"
                >
                  <Icon name="check" size={12} />W{index + 1}
                </span>
              ))}
              {!state.streak.current_week_has_match ? (
                <span className="flex h-7 flex-[1.5] items-center justify-center rounded-[10px] border-[1.5px] border-dashed border-gold-deep bg-[#FFFBEB] px-1 text-[10.5px] font-black text-gold-ink">
                  This week
                </span>
              ) : null}
            </div>

            <p
              className={`flex items-center gap-1.5 rounded-xl bg-white px-2.5 py-2 text-xs font-bold ${
                state.streak.current_week_has_match
                  ? 'text-win-ink'
                  : state.streak.at_risk
                    ? 'text-gold-ink'
                    : 'text-muted'
              }`}
            >
              <Icon
                name={
                  state.streak.current_week_has_match ? 'checkCircle' : 'flame'
                }
                size={14}
              />
              {state.streak.current_week_has_match
                ? 'You played this week — streak safe.'
                : state.streak.at_risk
                  ? 'At risk — play this week to keep your streak.'
                  : 'Play a match this week to start a streak.'}
            </p>
          </section>

          <section
            aria-labelledby="xp-heading"
            className="space-y-3 rounded-[22px] border-[1.5px] border-line bg-white p-4 shadow-[0_2px_0_rgba(30,27,75,0.03)]"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-9 items-center justify-center rounded-xl bg-brand font-display text-xl font-bold text-white shadow-[0_2px_0_#3730A3]">
                  {state.xp.level}
                </span>
                <div>
                  <h2
                    id="xp-heading"
                    className="font-display text-base font-semibold text-ink"
                  >
                    Level {state.xp.level}
                  </h2>
                  <p className="text-[11px] font-bold text-muted">
                    Keep climbing
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-gold-soft px-2.5 py-1.5 text-xs font-extrabold text-gold-ink">
                <Icon name="star" size={12} />
                {state.xp.total} XP
              </span>
            </div>

            <div className="space-y-1.5">
              <div
                role="progressbar"
                aria-label="XP progress"
                aria-valuemin={0}
                aria-valuemax={state.xp.level_span}
                aria-valuenow={state.xp.progress}
                className="h-2.5 overflow-hidden rounded-full bg-brand-soft"
              >
                <div
                  className="h-full rounded-full bg-brand"
                  style={{
                    width: `${state.xp.level_span > 0 ? Math.min(100, Math.max(0, (state.xp.progress / state.xp.level_span) * 100)) : 0}%`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11.5px] font-bold text-muted">
                  {state.xp.progress} / {state.xp.level_span} XP to level{' '}
                  {state.xp.level + 1}
                </p>
                <Link
                  to="/profile#xp-recent"
                  className="inline-flex items-center gap-0.5 text-[11.5px] font-extrabold text-brand-ink"
                >
                  See recent XP gains
                  <Icon name="chevronRight" size={12} />
                </Link>
              </div>
            </div>
          </section>

          <section className="grid grid-cols-2 gap-2.5" aria-label="Shortcuts">
            <Link
              to="/groups"
              className="flex items-center gap-2.5 rounded-2xl border-[1.5px] border-line bg-white p-3 shadow-[0_2px_0_#EAE2D3] transition hover:bg-sand"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-foos-soft text-foos-ink">
                <Icon name="users" size={18} />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-extrabold text-ink">
                  Your groups
                </span>
                <span className="block text-[10.5px] font-bold text-muted">
                  Crews &amp; matches
                </span>
              </span>
            </Link>
            <Link
              to="/matches"
              className="flex items-center gap-2.5 rounded-2xl border-[1.5px] border-line bg-white p-3 shadow-[0_2px_0_#EAE2D3] transition hover:bg-sand"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-tt-soft text-tt-ink">
                <Icon name="matches" size={18} />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-extrabold text-ink">
                  Your matches
                </span>
                <span className="block text-[10.5px] font-bold text-muted">
                  Scores &amp; results
                </span>
              </span>
            </Link>
          </section>
        </>
      )}
    </main>
  )
}
