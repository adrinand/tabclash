import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../api/client'
import { getStreak, getXP } from '../api/engagement'
import type { Streak, XPProgress } from '../api/types'
import { useAuth } from '../auth/AuthContext'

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
    <main className="mx-auto max-w-md space-y-5 px-4 py-6">
      <header className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">
          {me?.name ? `Hi, ${me.name}` : 'Home'}
        </h1>
        <p className="text-sm text-slate-600">
          Log a group match and keep your weekly streak going.
        </p>
      </header>

      <Link
        to="/matches/new"
        className="block rounded-lg bg-slate-900 px-4 py-3 text-center text-sm font-medium text-white transition-colors hover:bg-slate-800"
      >
        New match
      </Link>

      {state.status === 'loading' ? (
        <p role="status" className="text-sm text-slate-500">
          Loading your progress…
        </p>
      ) : state.status === 'error' ? (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-red-600">
            {state.message}
          </p>
          <button
            type="button"
            onClick={() => {
              setState({ status: 'loading' })
              void load()
            }}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50"
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          <section
            aria-labelledby="streak-heading"
            className="space-y-2 rounded-lg border border-slate-200 bg-white p-4"
          >
            <h2
              id="streak-heading"
              className="text-sm font-semibold text-slate-900"
            >
              Weekly streak
            </h2>
            <div className="flex items-end gap-4">
              <p className="text-3xl font-semibold tabular-nums text-slate-900">
                {state.streak.current_streak}
                <span className="ml-1 text-sm font-normal text-slate-500">
                  {state.streak.current_streak === 1 ? 'week' : 'weeks'}
                </span>
              </p>
              <p className="pb-1 text-xs text-slate-500">
                Longest: {state.streak.longest_streak}
              </p>
            </div>
            <p
              className={`rounded-lg px-3 py-2 text-xs ${
                state.streak.current_week_has_match
                  ? 'bg-emerald-50 text-emerald-800'
                  : state.streak.at_risk
                    ? 'bg-amber-50 text-amber-900'
                    : 'bg-slate-50 text-slate-600'
              }`}
            >
              {state.streak.current_week_has_match
                ? 'You played this week — streak safe.'
                : state.streak.at_risk
                  ? 'At risk — play this week to keep your streak.'
                  : 'Play a match this week to start a streak.'}
            </p>
          </section>

          <section
            aria-labelledby="xp-heading"
            className="space-y-3 rounded-lg border border-slate-200 bg-white p-4"
          >
            <div className="flex items-center justify-between gap-3">
              <h2
                id="xp-heading"
                className="text-sm font-semibold text-slate-900"
              >
                Level {state.xp.level}
              </h2>
              <span className="text-xs text-slate-500">
                {state.xp.total} XP
              </span>
            </div>
            <div className="space-y-1">
              <div
                role="progressbar"
                aria-label="XP progress"
                aria-valuemin={0}
                aria-valuemax={state.xp.level_span}
                aria-valuenow={state.xp.progress}
                className="h-2 overflow-hidden rounded-full bg-slate-100"
              >
                <div
                  className="h-full rounded-full bg-slate-900"
                  style={{
                    width: `${state.xp.level_span > 0 ? Math.min(100, Math.max(0, (state.xp.progress / state.xp.level_span) * 100)) : 0}%`,
                  }}
                />
              </div>
              <p className="text-xs text-slate-500">
                {state.xp.progress} / {state.xp.level_span} XP to level{' '}
                {state.xp.level + 1}
              </p>
            </div>
            <Link
              to="/profile"
              className="inline-block text-xs font-medium text-slate-700 underline transition-colors hover:text-slate-900"
            >
              See recent XP gains
            </Link>
          </section>
        </>
      )}
    </main>
  )
}
