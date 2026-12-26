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
      className={`space-y-2 rounded-lg border px-3 py-3 ${
        locked
          ? 'border-slate-200 bg-slate-50 text-slate-500'
          : 'border-slate-200 bg-white'
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
            locked
              ? 'bg-slate-200 text-slate-500'
              : 'bg-amber-50 text-amber-700'
          }`}
        >
          <AchievementIcon icon={achievement.icon} />
        </span>
        <div className="min-w-0 space-y-0.5">
          <p
            className={`text-sm font-medium ${
              locked ? 'text-slate-600' : 'text-slate-900'
            }`}
          >
            {achievement.name}
          </p>
          <p className="text-xs text-slate-500">{achievement.description}</p>
        </div>
      </div>

      {locked ? (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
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
            className="h-1.5 overflow-hidden rounded-full bg-slate-200"
          >
            <div
              className="h-full rounded-full bg-slate-500"
              style={{
                width: `${achievement.threshold > 0 ? (progress / achievement.threshold) * 100 : 0}%`,
              }}
            />
          </div>
        </div>
      ) : achievement.unlocked_at ? (
        <p className="text-xs text-emerald-700">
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
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-700">
        <AchievementIcon icon={achievement.icon} className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-900">{achievement.name}</p>
        <p className="text-xs text-slate-500">{achievement.description}</p>
      </div>
    </li>
  )
}
