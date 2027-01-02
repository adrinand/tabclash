import { useEffect, useRef } from 'react'
import { useAuth } from '../auth/AuthContext'
import { AchievementIcon } from './Achievements'
import { MascotSticker } from './Brand'
import { FORMAT_LABELS, SPORT_LABELS } from './MatchList'
import { Icon, SportIcon } from './icons'
import { useWeeklyRecap } from '../notifications/WeeklyRecapContext'
import type { NemesisChange } from '../api/types'

function deltaLabel(value: number): string {
  return `${value >= 0 ? '+' : ''}${value}`
}

function formatWeekRange(start: string, end: string): string {
  const startDate = new Date(`${start}T00:00:00Z`)
  const endDate = new Date(`${end}T00:00:00Z`)
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return `${start} – ${end}`
  }
  const month = new Intl.DateTimeFormat('en-GB', {
    month: 'short',
    timeZone: 'UTC',
  })
  if (start.slice(0, 7) === end.slice(0, 7)) {
    return `${startDate.getUTCDate()} – ${endDate.getUTCDate()} ${month.format(endDate)}`
  }
  return `${startDate.getUTCDate()} ${month.format(startDate)} – ${endDate.getUTCDate()} ${month.format(endDate)}`
}

function nemesisTitle(change: NemesisChange): string {
  const { before, after } = change
  if (before && after) {
    return before.user_id === after.user_id
      ? `Nemesis watch: still ${after.name}`
      : `Nemesis watch: ${before.name} → ${after.name}`
  }
  if (after) return `New nemesis: ${after.name}`
  if (before) return `Nemesis watch: shook off ${before.name}`
  return 'Nemesis watch'
}

function nemesisSummary(change: NemesisChange): string {
  const { before, after } = change
  if (before && after) {
    return before.user_id === after.user_id
      ? `${after.name} is still your nemesis — ${before.losses} → ${after.losses} losses in ${before.meetings} → ${after.meetings} meetings.`
      : `Nemesis changed from ${before.name} to ${after.name}.`
  }
  if (after) return `New nemesis: ${after.name}.`
  if (before) return `You shook off ${before.name}.`
  return 'Nemesis cleared.'
}

export function RecapSheet() {
  const { me } = useAuth()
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

  const firstName = me?.name?.trim().split(/\s+/)[0] ?? ''

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-4"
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
        className="max-h-[88vh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-[28px] border-[1.5px] border-line bg-chalk px-4 pt-3 pb-6 shadow-[0_-8px_30px_rgba(30,27,75,0.18)] sm:rounded-[28px]"
      >
        <div
          className="mx-auto h-1.5 w-11 rounded-full bg-[#D8D0C0]"
          aria-hidden="true"
        />

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <h2
              id="recap-title"
              className="font-display text-[22px] leading-tight font-bold tracking-tight text-ink"
            >
              Last week in Tabclash
            </h2>
            {recap ? (
              <p className="text-[11.5px] font-bold text-muted">
                {formatWeekRange(recap.week_start, recap.week_end)} ·{' '}
                {recap.timezone}
              </p>
            ) : null}
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            autoFocus
            aria-label="Close recap"
            onClick={closeRecap}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-[1.5px] border-line-strong bg-white text-ink shadow-[0_2px_0_#EAE2D3] transition enabled:hover:bg-sand"
          >
            <Icon name="x" size={16} />
          </button>
        </div>

        {loading ? (
          <p role="status" className="text-sm font-semibold text-muted">
            Loading last week’s recap…
          </p>
        ) : null}

        {error ? (
          <div className="space-y-2">
            <p
              role="alert"
              className="rounded-xl border border-lose-border bg-lose-pale px-3 py-2 text-sm font-bold text-lose-ink"
            >
              {error}
            </p>
            <button
              type="button"
              onClick={retry}
              className="rounded-xl border-[1.5px] border-line-strong bg-white px-3 py-1.5 text-sm font-extrabold text-ink shadow-[0_2px_0_#EAE2D3] transition enabled:hover:bg-sand"
            >
              Try again
            </button>
          </div>
        ) : null}

        {!loading && !error && recap ? (
          <>
            {!hasAnyContent ? (
              <p className="rounded-2xl border-[1.5px] border-line bg-white px-4 py-3 text-sm font-semibold text-muted">
                No verified matches or awards last week.
              </p>
            ) : null}

            <div className="relative flex items-center justify-between gap-2 overflow-hidden rounded-[22px] bg-brand px-4 py-3 text-white shadow-[0_3px_0_#3730A3]">
              <div className="relative z-10 max-w-[200px] space-y-1.5">
                <p className="font-display text-[22px] leading-[1.1] font-bold">
                  {recap.wins > 0 ? 'Cracking week' : 'Nice week'}
                  {firstName ? `, ${firstName}!` : '!'}
                </p>
                {recap.has_matches ? (
                  <p className="text-xs font-bold text-[#E0E7FF]">
                    {recap.matches} verified{' '}
                    {recap.matches === 1 ? 'match' : 'matches'} · {recap.wins}–
                    {recap.losses} record
                  </p>
                ) : (
                  <p className="text-xs font-bold text-[#E0E7FF]">
                    No verified matches last week
                  </p>
                )}
                {recap.xp_earned !== 0 ? (
                  <span className="inline-flex w-fit items-center gap-1 rounded-full bg-gold px-2.5 py-1 text-[12px] font-black text-ink">
                    <Icon name="star" size={13} />+{recap.xp_earned} XP earned
                  </span>
                ) : null}
              </div>
              <div className="-mr-3 shrink-0">
                <MascotSticker pose="trophy" size={124} />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl bg-brand-soft px-2 py-2.5 text-center">
                <p className="font-display text-[28px] leading-none font-bold text-brand-ink">
                  {recap.matches}
                </p>
                <p className="mt-1 text-[11px] font-extrabold text-brand-ink">
                  Matches
                </p>
              </div>
              <div className="rounded-2xl bg-win-soft px-2 py-2.5 text-center">
                <p className="font-display text-[28px] leading-none font-bold text-win-ink">
                  {recap.wins}
                </p>
                <p className="mt-1 text-[11px] font-extrabold text-win-ink">
                  Wins
                </p>
              </div>
              <div className="rounded-2xl bg-lose-soft px-2 py-2.5 text-center">
                <p className="font-display text-[28px] leading-none font-bold text-lose-ink">
                  {recap.losses}
                </p>
                <p className="mt-1 text-[11px] font-extrabold text-lose-ink">
                  Losses
                </p>
              </div>
            </div>

            {recap.rating_deltas.length > 0 ? (
              <section
                aria-labelledby="recap-ratings-heading"
                className="space-y-1.5 rounded-2xl border-[1.5px] border-line bg-white p-3 shadow-[0_2px_0_rgba(30,27,75,0.03)]"
              >
                <h3
                  id="recap-ratings-heading"
                  className="text-[11px] font-extrabold tracking-wide text-muted uppercase"
                >
                  Rating changes
                </h3>
                <ul className="space-y-1.5">
                  {recap.rating_deltas.map((item) => (
                    <li
                      key={`${item.group_id}/${item.sport}/${item.format}`}
                      className="flex items-center justify-between gap-3 rounded-xl bg-sand px-2.5 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <SportIcon
                          sport={item.sport}
                          size={16}
                          className={
                            item.sport === 'foosball'
                              ? 'text-foos-strong'
                              : 'text-tt-strong'
                          }
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[12.5px] font-extrabold text-ink">
                            {item.group_name} · {SPORT_LABELS[item.sport]}{' '}
                            {FORMAT_LABELS[item.format]}
                          </p>
                          <p className="text-[10.5px] font-semibold text-muted">
                            {item.matches}{' '}
                            {item.matches === 1 ? 'match' : 'matches'}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-extrabold tabular-nums ${
                          item.delta >= 0
                            ? 'bg-win-soft text-win-ink'
                            : 'bg-lose-soft text-lose-ink'
                        }`}
                      >
                        {deltaLabel(item.delta)} {item.delta >= 0 ? '▲' : '▼'}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {recap.best_win ? (
              <section
                aria-labelledby="recap-best-win-heading"
                className="space-y-1.5 rounded-2xl border-[1.5px] border-gold-border bg-[#FFFBF0] p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3
                    id="recap-best-win-heading"
                    className="flex items-center gap-1 text-[11px] font-extrabold tracking-wide text-gold-ink uppercase"
                  >
                    <Icon name="trophySolid" size={11} /> Best win
                  </h3>
                  <span className="rounded-full bg-win-soft px-2.5 py-0.5 text-[11px] font-extrabold text-win-ink">
                    {deltaLabel(recap.best_win.rating_delta)} rating
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-ink">
                    <span className="font-display text-[21px] leading-none font-bold">
                      {recap.best_win.final[0]}–{recap.best_win.final[1]}
                    </span>{' '}
                    <span className="text-[13px] font-extrabold">
                      vs {recap.best_win.opponents.join(', ')}
                    </span>
                  </p>
                  <p className="mt-1 text-[11px] font-semibold text-muted">
                    {recap.best_win.group_name} ·{' '}
                    {SPORT_LABELS[recap.best_win.sport]}{' '}
                    {FORMAT_LABELS[recap.best_win.format]}
                  </p>
                </div>
              </section>
            ) : null}

            {recap.achievements.length > 0 ? (
              <section
                aria-labelledby="recap-achievements-heading"
                className="space-y-2 rounded-2xl border-[1.5px] border-gold-border bg-[#FFFBF0] p-3"
              >
                <h3
                  id="recap-achievements-heading"
                  className="text-[11px] font-extrabold tracking-wide text-gold-ink uppercase"
                >
                  New badges
                </h3>
                <ul className="space-y-2">
                  {recap.achievements.map((item) => (
                    <li
                      key={`${item.code}/${item.unlocked_at}`}
                      className="flex items-center gap-2.5 rounded-xl border border-gold-border bg-gold-soft/70 px-2.5 py-2"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-white text-gold-ink">
                        <AchievementIcon icon={item.icon} className="h-4 w-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[12.5px] font-extrabold text-ink">
                          {item.name}
                        </span>
                        <span className="block text-[10.5px] font-semibold text-muted">
                          {item.description}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {recap.nemesis_changes.length > 0 ? (
              <section
                aria-labelledby="recap-nemesis-heading"
                className="space-y-2"
              >
                <h3 id="recap-nemesis-heading" className="sr-only">
                  Nemesis changes
                </h3>
                <ul className="space-y-2">
                  {recap.nemesis_changes.map((change) => (
                    <li
                      key={`${change.group_id}/${change.sport}/${change.format}`}
                      className="flex items-start gap-2.5 rounded-2xl border-[1.5px] border-lose-border bg-lose-pale px-3 py-2.5"
                    >
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-lose">
                        <Icon name="bolt" size={16} />
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-[12px] font-extrabold text-lose-ink">
                          {nemesisTitle(change)}
                        </p>
                        <p className="text-[11px] font-semibold text-muted">
                          {nemesisSummary(change)}
                        </p>
                        <p className="text-[10px] font-semibold text-faint">
                          {change.group_name} · {SPORT_LABELS[change.sport]} ·{' '}
                          {FORMAT_LABELS[change.format]}
                        </p>
                      </div>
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
