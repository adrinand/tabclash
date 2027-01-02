import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import type { AppNotification } from '../api/types'
import { PullToRefresh } from '../components/PullToRefresh'
import { RefreshButton } from '../components/RefreshButton'
import { Icon } from '../components/icons'
import { useNotifications } from '../notifications/NotificationsContext'

function relativeTime(iso: string): string {
  const timestamp = new Date(iso).getTime()
  if (Number.isNaN(timestamp)) return iso
  const seconds = Math.round((Date.now() - timestamp) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(iso).toLocaleDateString()
}

function achievementLabel(code: unknown): string | null {
  if (typeof code !== 'string' || code.length === 0) return null
  const words = code.replaceAll('_', ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

function notificationLink(notification: AppNotification): string | null {
  if (notification.link) {
    if (
      notification.link.startsWith('/') &&
      !notification.link.startsWith('//')
    ) {
      return notification.link
    }
  }
  if (notification.type === 'achievement_unlocked') {
    return '/profile#achievements'
  }
  const matchID =
    notification.match_id ??
    (typeof notification.data.match_id === 'string'
      ? notification.data.match_id
      : null)
  return matchID ? `/matches/${encodeURIComponent(matchID)}` : null
}

function notificationCopy(notification: AppNotification): {
  title: string
  body: string
  to: string | null
} {
  const to = notificationLink(notification)

  switch (notification.type) {
    case 'result_submitted':
      return {
        title: 'Result submitted',
        body: 'Your opponent submitted a result. Confirm or dispute it.',
        to,
      }
    case 'result_confirmed':
      return {
        title: 'Result confirmed',
        body: 'The match result was confirmed.',
        to,
      }
    case 'result_voided':
      return {
        title: 'Result voided',
        body: 'The match result was voided.',
        to,
      }
    case 'match_disputed':
      return {
        title: 'Result disputed',
        body: 'The match result was disputed and needs review.',
        to,
      }
    case 'match_reminder':
      return {
        title: 'Match reminder',
        body: 'Your match is still waiting for players or a result.',
        to,
      }
    case 'achievement_unlocked': {
      const label = achievementLabel(notification.data.achievement_code)
      return {
        title: 'Achievement unlocked',
        body: label
          ? `You unlocked ${label}.`
          : 'You unlocked a new achievement.',
        to,
      }
    }
    default:
      return {
        title: 'Notification',
        body: 'You have a new notification.',
        to,
      }
  }
}

function notificationStyle(type: AppNotification['type']): {
  icon: string
  tile: string
} {
  switch (type) {
    case 'result_submitted':
      return { icon: 'clock', tile: 'bg-gold-soft text-gold-ink' }
    case 'result_confirmed':
      return { icon: 'checkCircle', tile: 'bg-win-soft text-win-ink' }
    case 'result_voided':
      return { icon: 'x', tile: 'bg-neutral-soft text-neutral-ink' }
    case 'match_disputed':
      return { icon: 'flag', tile: 'bg-lose-soft text-lose-ink' }
    case 'match_reminder':
      return { icon: 'bell', tile: 'bg-brand-soft text-brand-ink' }
    case 'achievement_unlocked':
      return { icon: 'trophy', tile: 'bg-gold-soft text-gold-ink' }
    default:
      return { icon: 'bell', tile: 'bg-brand-soft text-brand-ink' }
  }
}

export function NotificationsPage() {
  const navigate = useNavigate()
  const { notifications, loaded, loading, error, refresh, markRead } =
    useNotifications()
  const loadedAtMount = useRef(loaded)
  const didMountRefresh = useRef(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  useEffect(() => {
    if (didMountRefresh.current) return
    didMountRefresh.current = true
    if (loadedAtMount.current) {
      void refresh()
    }
  }, [refresh])

  async function readOne(id: string) {
    setBusyId(id)
    setActionError(null)
    try {
      await markRead(id)
    } catch (caught) {
      setActionError(
        caught instanceof Error
          ? caught.message
          : 'Could not mark the notification as read.',
      )
      throw caught
    } finally {
      setBusyId(null)
    }
  }

  async function handleOpen(notification: AppNotification) {
    const copy = notificationCopy(notification)
    if (notification.read_at === null) {
      try {
        await readOne(notification.id)
      } catch {
        // readOne surfaced the error; navigation should not be blocked.
      }
    }
    if (copy.to) {
      navigate(copy.to)
    }
  }

  async function handleMarkRead(notification: AppNotification) {
    try {
      await readOne(notification.id)
    } catch {
      // readOne already surfaced the error.
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-6">
      <PullToRefresh onRefresh={refresh}>
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-[26px] leading-tight font-bold tracking-tight text-ink">
                Notifications
              </h1>
              <p className="text-xs font-semibold text-muted">
                Result confirmations, disputes and milestones.
              </p>
            </div>
            <RefreshButton onClick={() => void refresh()} disabled={loading} />
          </div>

          {actionError ? (
            <p
              role="alert"
              className="rounded-xl border border-lose-border bg-lose-pale px-3 py-2 text-sm font-bold text-lose-ink"
            >
              {actionError}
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
                onClick={() => void refresh()}
                className="rounded-xl border-[1.5px] border-line-strong bg-white px-3 py-1.5 text-sm font-extrabold text-ink shadow-[0_2px_0_#EAE2D3] transition enabled:hover:bg-sand"
              >
                Try again
              </button>
            </div>
          ) : null}

          {!loaded || (loading && notifications.length === 0) ? (
            <p role="status" className="text-sm font-semibold text-muted">
              Loading notifications…
            </p>
          ) : notifications.length === 0 ? (
            error ? null : (
              <div className="space-y-2 rounded-[22px] border-[1.5px] border-dashed border-line-strong bg-white px-4 py-8 text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand-ink">
                  <Icon name="bell" size={24} />
                </span>
                <p className="font-display text-[17px] font-semibold text-ink">
                  No notifications yet.
                </p>
                <p className="text-xs font-semibold text-muted">
                  Match updates and unlocked badges will land here.
                </p>
              </div>
            )
          ) : (
            <>
              <ul className="space-y-2">
                {notifications.map((notification) => {
                  const copy = notificationCopy(notification)
                  const unread = notification.read_at === null
                  const style = notificationStyle(notification.type)
                  return (
                    <li
                      key={notification.id}
                      className={`flex items-start gap-2.5 rounded-2xl border-[1.5px] px-3 py-3 transition ${
                        unread
                          ? 'border-brand-border bg-[#FCFBFF] shadow-[0_2px_0_rgba(30,27,75,0.03)]'
                          : 'border-line bg-sand/60'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={busyId === notification.id}
                        onClick={() => void handleOpen(notification)}
                        className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                      >
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${style.tile}`}
                        >
                          <Icon name={style.icon} size={17} />
                        </span>
                        <span className="min-w-0 flex-1 space-y-0.5">
                          {unread ? (
                            <span className="sr-only">Unread: </span>
                          ) : null}
                          <span
                            className={`flex items-center gap-1.5 text-sm ${
                              unread
                                ? 'font-extrabold text-ink'
                                : 'font-bold text-ink/80'
                            }`}
                          >
                            {copy.title}
                            {unread ? (
                              <span
                                aria-hidden="true"
                                className="h-1.5 w-1.5 rounded-full bg-brand"
                              />
                            ) : null}
                          </span>
                          <span className="block text-xs leading-relaxed font-semibold text-muted">
                            {copy.body}
                          </span>
                          <span className="block text-[10.5px] font-bold text-faint">
                            <time dateTime={notification.created_at}>
                              {relativeTime(notification.created_at)}
                            </time>
                          </span>
                        </span>
                      </button>
                      {unread ? (
                        <button
                          type="button"
                          disabled={busyId === notification.id}
                          onClick={() => void handleMarkRead(notification)}
                          className="shrink-0 rounded-xl border-[1.5px] border-line-strong bg-white px-2 py-1 text-[11px] font-extrabold text-ink shadow-[0_1px_0_#EAE2D3] transition enabled:hover:bg-sand disabled:opacity-50"
                        >
                          Mark read
                        </button>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
              {notifications.length >= 100 ? (
                <p className="text-center text-xs font-semibold text-muted">
                  Showing the 100 most recent.
                </p>
              ) : null}
            </>
          )}
        </div>
      </PullToRefresh>
    </main>
  )
}
