import { useEffect, useRef } from 'react'
import { AchievementUnlockRow } from './Achievements'
import { FORMAT_LABELS, SPORT_LABELS } from './MatchList'
import { useWeeklyRecap } from '../notifications/WeeklyRecapContext'

function deltaLabel(value: number): string {
  return `${value >= 0 ? '+' : ''}${value}`
}

export function RecapSheet() {
  const { recap, visible, loading, error, closeRecap, retry } = useWeeklyRecap()
  const dialogRef = useRef<HTMLElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!visible) return
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButtonRef.current?.focus()

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeRecap()
        return
      }
      if (event.key !== 'Tab') return
      const dialog = dialogRef.current
      if (!dialog) return
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => !element.hasAttribute('disabled'))
      if (focusable.length === 0) {
        event.preventDefault()
        dialog.focus()
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first?.focus()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      previouslyFocused?.focus()
    }
  }, [closeRecap, visible])

  if (!visible) {
    return null
  }

  const hasAnyContent =
    recap !== null &&
    (recap.matches > 0 ||
      recap.xp_earned !== 0 ||
      recap.rating_deltas.length > 0 ||
      recap.achievements.length > 0 ||
      recap.best_win !== null ||
      recap.nemesis_changes.length > 0)

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) closeRecap()
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="recap-title"
        tabIndex={-1}
        className="max-h-[88vh] w-full max-w-md space-y-5 overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2
              id="recap-title"
              className="text-lg font-semibold tracking-tight text-slate-900"
            >
              Last week in Tabclash
            </h2>
            {recap ? (
              <p className="text-xs text-slate-500">
                {recap.week_start} – {recap.week_end}
              </p>
            ) : null}
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Close recap"
            onClick={closeRecap}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50"
          >
            Close
          </button>
        </div>

        {loading ? (
          <p role="status" className="text-sm text-slate-500">
            Loading last week’s recap…
          </p>
        ) : null}

        {error ? (
          <div className="space-y-2">
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
            <button
              type="button"
              onClick={retry}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50"
            >
              Try again
            </button>
          </div>
        ) : null}

        {!loading && !error && recap ? (
          <>
            {!hasAnyContent ? (
              <p className="text-sm text-slate-500">
                No verified matches or awards last week.
              </p>
            ) : null}

            <section
              aria-labelledby="recap-matches-heading"
              className="space-y-2"
            >
              <h3
                id="recap-matches-heading"
                className="text-sm font-semibold text-slate-900"
              >
                Matches
              </h3>
              {recap.has_matches ? (
                <p className="text-sm text-slate-700">
                  <span className="font-semibold text-slate-900">
                    {recap.matches}
                  </span>{' '}
                  verified {recap.matches === 1 ? 'match' : 'matches'} ·{' '}
                  <span className="font-semibold text-slate-900">
                    {recap.wins}–{recap.losses}
                  </span>{' '}
                  record
                </p>
              ) : (
                <p className="text-sm text-slate-500">
                  No verified matches last week.
                </p>
              )}
            </section>

            {recap.xp_earned !== 0 ? (
              <section aria-labelledby="recap-xp-heading" className="space-y-1">
                <h3
                  id="recap-xp-heading"
                  className="text-sm font-semibold text-slate-900"
                >
                  XP earned
                </h3>
                <p className="text-sm text-slate-700">
                  <span className="font-semibold text-slate-900">
                    +{recap.xp_earned}
                  </span>{' '}
                  XP
                </p>
              </section>
            ) : null}

            {recap.rating_deltas.length > 0 ? (
              <section
                aria-labelledby="recap-ratings-heading"
                className="space-y-2"
              >
                <h3
                  id="recap-ratings-heading"
                  className="text-sm font-semibold text-slate-900"
                >
                  Rating changes
                </h3>
                <ul className="space-y-1.5">
                  {recap.rating_deltas.map((item) => (
                    <li
                      key={`${item.group_id}/${item.sport}/${item.format}`}
                      className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-sm"
                    >
                      <span className="min-w-0 text-slate-700">
                        <span className="block truncate font-medium text-slate-900">
                          {item.group_name}
                        </span>
                        <span className="text-xs text-slate-500">
                          {SPORT_LABELS[item.sport]} ·{' '}
                          {FORMAT_LABELS[item.format]} · {item.matches}{' '}
                          {item.matches === 1 ? 'match' : 'matches'}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 font-semibold tabular-nums ${
                          item.delta >= 0 ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {deltaLabel(item.delta)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {recap.best_win ? (
              <section
                aria-labelledby="recap-best-win-heading"
                className="space-y-1"
              >
                <h3
                  id="recap-best-win-heading"
                  className="text-sm font-semibold text-slate-900"
                >
                  Best win
                </h3>
                <p className="text-sm text-slate-700">
                  {recap.best_win.final[0]}–{recap.best_win.final[1]} vs{' '}
                  {recap.best_win.opponents.join(', ')} ·{' '}
                  {SPORT_LABELS[recap.best_win.sport]} (
                  {deltaLabel(recap.best_win.rating_delta)} rating)
                </p>
              </section>
            ) : null}

            {recap.achievements.length > 0 ? (
              <section
                aria-labelledby="recap-achievements-heading"
                className="space-y-2"
              >
                <h3
                  id="recap-achievements-heading"
                  className="text-sm font-semibold text-slate-900"
                >
                  Achievements unlocked
                </h3>
                <ul className="space-y-2">
                  {recap.achievements.map((item) => (
                    <AchievementUnlockRow
                      key={`${item.code}/${item.unlocked_at}`}
                      achievement={item}
                    />
                  ))}
                </ul>
              </section>
            ) : null}

            {recap.nemesis_changes.length > 0 ? (
              <section
                aria-labelledby="recap-nemesis-heading"
                className="space-y-2"
              >
                <h3
                  id="recap-nemesis-heading"
                  className="text-sm font-semibold text-slate-900"
                >
                  Nemesis changes
                </h3>
                <ul className="space-y-1.5">
                  {recap.nemesis_changes.map((change) => (
                    <li
                      key={`${change.group_id}/${change.sport}/${change.format}`}
                      className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700"
                    >
                      <span className="block text-xs text-slate-500">
                        {change.group_name} · {SPORT_LABELS[change.sport]} ·{' '}
                        {FORMAT_LABELS[change.format]}
                      </span>
                      {change.before && change.after
                        ? change.before.user_id === change.after.user_id
                          ? `${change.after.name} is still your nemesis — ${change.before.losses} → ${change.after.losses} losses in ${change.before.meetings} → ${change.after.meetings} meetings.`
                          : `Nemesis changed from ${change.before.name} to ${change.after.name}.`
                        : change.after
                          ? `New nemesis: ${change.after.name}.`
                          : change.before
                            ? `You shook off ${change.before.name}.`
                            : 'Nemesis cleared.'}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        ) : null}
      </section>
    </div>
  )
}
