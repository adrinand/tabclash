import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import {
  NotificationsProvider,
  useNotifications,
} from './notifications/NotificationsContext'
import { WeeklyRecapProvider } from './notifications/WeeklyRecapContext'
import { RecapSheet } from './components/RecapSheet'

type NavIconName = 'home' | 'groups' | 'matches' | 'notifications' | 'profile'

function NavIcon({ name }: { name: NavIconName }) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: 'h-5 w-5',
    'aria-hidden': true,
  }

  switch (name) {
    case 'home':
      return (
        <svg {...common}>
          <path d="m3 11 9-8 9 8" />
          <path d="M5 10v10h14V10" />
          <path d="M10 20v-6h4v6" />
        </svg>
      )
    case 'groups':
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3" />
          <path d="M3 20a6 6 0 0 1 12 0" />
          <circle cx="17" cy="9" r="2.5" />
          <path d="M16 14.5a5 5 0 0 1 5 5" />
        </svg>
      )
    case 'matches':
      return (
        <svg {...common}>
          <circle cx="8" cy="15" r="3" />
          <path d="m10.5 12.5 8-8 2 2-8 8" />
          <path d="m14 9 2 2" />
          <circle cx="17" cy="16" r="2" />
        </svg>
      )
    case 'notifications':
      return (
        <svg {...common}>
          <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z" />
          <path d="M10 21h4" />
        </svg>
      )
    case 'profile':
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21a8 8 0 0 1 16 0" />
        </svg>
      )
  }
}

function UnreadBadge({ count }: { count: number }) {
  if (count <= 0) return null
  return (
    <span className="ml-1 inline-flex min-w-4 items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
      {count > 99 ? '99+' : count}
    </span>
  )
}

const navItems: Array<{
  to: string
  label: string
  icon: NavIconName
  end?: boolean
  notifications?: boolean
}> = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/groups', label: 'Groups', icon: 'groups' },
  { to: '/matches', label: 'Matches', icon: 'matches' },
  {
    to: '/notifications',
    label: 'Notifications',
    icon: 'notifications',
    notifications: true,
  },
  { to: '/profile', label: 'Profile', icon: 'profile' },
]

function DesktopNav() {
  const { unreadCount } = useNotifications()
  return (
    <nav aria-label="Primary" className="flex items-center gap-4">
      {[navItems[2], navItems[1], navItems[3], navItems[4]].map(
        (item) =>
          item && (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `inline-flex items-center text-sm transition-colors ${
                  isActive
                    ? 'font-medium text-slate-900'
                    : 'text-slate-600 hover:text-slate-900'
                }`
              }
            >
              {item.label}
              {item.notifications ? <UnreadBadge count={unreadCount} /> : null}
            </NavLink>
          ),
      )}
    </nav>
  )
}

function BottomNav() {
  const { unreadCount } = useNotifications()
  return (
    <nav
      aria-label="Mobile primary"
      className="fixed left-1/2 z-30 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-around rounded-2xl border border-slate-200 bg-white/95 px-2 py-2 shadow-lg backdrop-blur"
      style={{ bottom: 'max(1rem, env(safe-area-inset-bottom))' }}
    >
      {navItems.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            `relative flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] transition-colors ${
              isActive
                ? 'bg-slate-900 font-medium text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`
          }
        >
          <span className="relative">
            <NavIcon name={item.icon} />
            {item.notifications && unreadCount > 0 ? (
              <span className="absolute -right-2.5 -top-1.5 inline-flex min-w-4 items-center justify-center rounded-full bg-red-600 px-1 py-0.5 text-[9px] font-semibold leading-none text-white">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            ) : null}
          </span>
          <span className="max-w-full truncate">{item.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}

function useIsDesktopLayout(): boolean {
  const read = () => {
    if (typeof window === 'undefined') return true
    if (typeof window.matchMedia === 'function') {
      return window.matchMedia('(min-width: 1024px)').matches
    }
    return window.innerWidth >= 1024
  }
  const [isDesktop, setIsDesktop] = useState(read)

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(min-width: 1024px)')
    const update = () => setIsDesktop(query.matches)
    update()
    query.addEventListener?.('change', update)
    return () => query.removeEventListener?.('change', update)
  }, [])

  return isDesktop
}

function AppShell({ children }: { children: ReactNode }) {
  const isDesktop = useIsDesktopLayout()

  return (
    <div className="min-h-dvh bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="text-lg font-semibold tracking-tight">
            Tabclash
          </Link>
          {isDesktop ? <DesktopNav /> : null}
        </div>
      </header>
      <div className="pb-24 lg:pb-0">{children}</div>
      {isDesktop ? null : <BottomNav />}
      <RecapSheet />
    </div>
  )
}

export function AppLayout() {
  return (
    <NotificationsProvider>
      <WeeklyRecapProvider>
        <AppShell>
          <Outlet />
        </AppShell>
      </WeeklyRecapProvider>
    </NotificationsProvider>
  )
}
