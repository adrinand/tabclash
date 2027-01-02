import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import {
  NotificationsProvider,
  useNotifications,
} from './notifications/NotificationsContext'
import { WeeklyRecapProvider } from './notifications/WeeklyRecapContext'
import { RecapSheet } from './components/RecapSheet'
import { BrandLockup } from './components/Brand'
import { useAuth } from './auth/AuthContext'

type NavIconName = 'home' | 'groups' | 'matches' | 'notifications'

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
        <svg {...common} fill="currentColor" stroke="none">
          <path d="M13.2 2.2 3.8 13.8c-.3.4 0 .9.5.9H11l-1 7.2c-.1.6.7.9 1 .4l9.4-11.6c.3-.4 0-.9-.5-.9H13l1-7.2c.1-.6-.7-.9-1-.4Z" />
        </svg>
      )
    case 'notifications':
      return (
        <svg {...common}>
          <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z" />
          <path d="M10 21h4" />
        </svg>
      )
  }
}

function UnreadBadge({ count }: { count: number }) {
  if (count <= 0) return null
  return (
    <span className="ml-1 inline-flex min-w-4 items-center justify-center rounded-full bg-coral px-1.5 py-0.5 text-[10px] font-black leading-none text-white">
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
]

function DesktopNav() {
  const { unreadCount } = useNotifications()
  return (
    <nav aria-label="Primary" className="flex items-center gap-1">
      {navItems
        .filter((item) => item.to !== '/')
        .map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `inline-flex items-center rounded-xl px-3.5 py-2 text-sm font-extrabold transition-colors ${
                isActive
                  ? 'bg-brand-soft text-brand-ink'
                  : 'text-muted hover:bg-sand hover:text-ink'
              }`
            }
          >
            {item.label}
            {item.notifications ? <UnreadBadge count={unreadCount} /> : null}
          </NavLink>
        ))}
    </nav>
  )
}

function BottomNav() {
  const { unreadCount } = useNotifications()
  return (
    <nav
      aria-label="Mobile primary"
      className="fixed left-1/2 z-30 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-around gap-1 rounded-[22px] border-[1.5px] border-line bg-white/95 p-1.5 shadow-[0_4px_0_rgba(30,27,75,0.06)] backdrop-blur"
      style={{ bottom: 'max(1rem, env(safe-area-inset-bottom))' }}
    >
      {navItems.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            `relative flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-2xl px-1 py-2 text-[10px] font-extrabold transition-colors ${
              isActive
                ? 'bg-brand text-white'
                : 'text-muted hover:bg-sand hover:text-ink'
            }`
          }
        >
          <span className="relative">
            <NavIcon name={item.icon} />
            {item.notifications && unreadCount > 0 ? (
              <span className="absolute -top-1.5 -right-2.5 inline-flex min-w-4 items-center justify-center rounded-full bg-coral px-1 py-0.5 text-[9px] font-black leading-none text-white">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            ) : null}
          </span>
          <span
            className={`whitespace-nowrap ${
              item.notifications ? 'text-[9px]' : ''
            }`}
          >
            {item.label}
          </span>
        </NavLink>
      ))}
    </nav>
  )
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  const first = parts[0]?.charAt(0) ?? ''
  const last = parts.length > 1 ? (parts.at(-1)?.charAt(0) ?? '') : ''
  return `${first}${last}`.toUpperCase()
}

function ProfileAvatar() {
  const { me } = useAuth()
  return (
    <Link
      to="/profile"
      aria-label="Profile"
      title="Profile"
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-brand bg-brand-soft text-xs font-black text-brand-ink transition hover:border-brand-dark"
    >
      {me?.avatar ? (
        <img src={me.avatar} alt="" className="h-full w-full object-cover" />
      ) : (
        initials(me?.name ?? '')
      )}
    </Link>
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
    <div className="min-h-dvh bg-chalk text-ink">
      <header className="border-b-[1.5px] border-line bg-chalk">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <Link
            to="/"
            aria-label="Tabclash home"
            className="rounded-xl transition-opacity hover:opacity-85"
          >
            <BrandLockup size={32} />
          </Link>
          <div className="flex items-center gap-2">
            {isDesktop ? <DesktopNav /> : null}
            <ProfileAvatar />
          </div>
        </div>
      </header>
      <div className="pb-24 lg:pb-0">{children}</div>
      {isDesktop ? null : <BottomNav />}
      <RecapSheet />
    </div>
  )
}

export function AppLayout({ children }: { children?: ReactNode }) {
  return (
    <NotificationsProvider>
      <WeeklyRecapProvider>
        <AppShell>{children ?? <Outlet />}</AppShell>
      </WeeklyRecapProvider>
    </NotificationsProvider>
  )
}
