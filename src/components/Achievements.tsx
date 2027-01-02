import type { Achievement, AchievementUnlock } from '../api/types'

export function AchievementIcon({
  icon,
  className = 'h-5 w-5',
}: {
  icon: string
  className?: string
}) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true,
  }

  switch (icon) {
    case 'flag':
      return (
        <svg {...common}>
          <path d="M5 21V4" />
          <path d="M5 4h11l-2 4 2 4H5" />
        </svg>
      )
    case 'trophy':
      return (
        <svg {...common}>
          <path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" />
          <path d="M8 6H5a3 3 0 0 0 3 3" />
          <path d="M16 6h3a3 3 0 0 1-3 3" />
          <path d="M12 13v4" />
          <path d="M8 20h8" />
          <path d="M9 17h6" />
        </svg>
      )
    case 'fire':
      return (
        <svg {...common}>
          <path d="M12 3c1 3 4 4.5 4 8a4 4 0 0 1-8 0c0-1.5.5-2.5 1.5-3.5C9 9 9 7 9 6c1 1 2 1.5 3-3Z" />
          <path d="M12 21a5 5 0 0 0 5-5" />
          <path d="M8 20a6 6 0 0 1-2-4" />
        </svg>
      )
    case 'calendar':
      return (
        <svg {...common}>
          <rect x="4" y="5" width="16" height="15" rx="2" />
          <path d="M8 3v4M16 3v4M4 10h16" />
        </svg>
      )
    case 'check':
      return (
        <svg {...common}>
          <path d="m5 12 4.5 4.5L19 7" />
        </svg>
      )
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="5" />
          <path d="m8.5 12.5-1 8 4.5-2 4.5 2-1-8" />
        </svg>
      )
  }
}

export function AchievementBadge({
  achievement,
}: {
  achievement: Achievement
}) {
  const locked = !achievement.unlocked
  const progress = Math.min(achievement.progress, achievement.threshold)

  return (
    <li
      className={`space-y-2.5 rounded-2xl border-[1.5px] px-3.5 py-3 ${
        locked
          ? 'border-line bg-sand/70 text-muted'
          : 'border-gold-border bg-[#FFFDF4] shadow-[0_2px_0_rgba(30,27,75,0.03)]'
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] ${
            locked
              ? 'bg-line text-faint'
              : 'bg-gold-soft text-gold-ink shadow-[inset_0_-2px_0_rgba(30,27,75,0.08)]'
          }`}
        >
          <AchievementIcon icon={achievement.icon} />
        </span>
        <div className="min-w-0 space-y-0.5">
          <p
            className={`text-sm font-bold ${
              locked ? 'text-muted' : 'text-ink'
            }`}
          >
            {achievement.name}
          </p>
          <p className="text-xs font-semibold text-muted">
            {achievement.description}
          </p>
        </div>
      </div>

      {locked ? (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] font-extrabold text-muted">
            <span>In progress</span>
            <span className="tabular-nums">
              {progress} / {achievement.threshold}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label={`${achievement.name} progress`}
            aria-valuemin={0}
            aria-valuemax={achievement.threshold}
            aria-valuenow={progress}
            className="h-2 overflow-hidden rounded-full bg-line"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-brand to-brand"
              style={{
                width: `${achievement.threshold > 0 ? (progress / achievement.threshold) * 100 : 0}%`,
              }}
            />
          </div>
        </div>
      ) : achievement.unlocked_at ? (
        <p className="text-xs font-extrabold text-win-ink">
          Unlocked{' '}
          <time dateTime={achievement.unlocked_at}>
            {new Date(achievement.unlocked_at).toLocaleDateString()}
          </time>
        </p>
      ) : null}
    </li>
  )
}

export function AchievementUnlockRow({
  achievement,
}: {
  achievement: AchievementUnlock
}) {
  return (
    <li className="flex items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gold-soft text-gold-ink">
        <AchievementIcon icon={achievement.icon} className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-bold text-ink">{achievement.name}</p>
        <p className="text-xs font-semibold text-muted">
          {achievement.description}
        </p>
      </div>
    </li>
  )
}
