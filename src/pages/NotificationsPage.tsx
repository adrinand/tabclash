import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import type { AppNotification } from '../api/types'
import { PullToRefresh } from '../components/PullToRefresh'
import { RefreshButton } from '../components/RefreshButton'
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
            <h1 className="text-xl font-semibold tracking-tight">
              Notifications
            </h1>
            <RefreshButton onClick={() => void refresh()} disabled={loading} />
          </div>

          {actionError ? (
            <p role="alert" className="text-sm text-red-600">
              {actionError}
            </p>
          ) : null}

          {error ? (
            <div className="space-y-2">
              <p role="alert" className="text-sm text-red-600">
                {error}
              </p>
              <button
                type="button"
                onClick={() => void refresh()}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50"
              >
                Try again
              </button>
            </div>
          ) : null}

          {!loaded || (loading && notifications.length === 0) ? (
            <p role="status" className="text-sm text-slate-500">
              Loading notifications…
            </p>
          ) : notifications.length === 0 ? (
            error ? null : (
              <p className="text-sm text-slate-500">No notifications yet.</p>
            )
          ) : (
            <>
              <ul className="space-y-2">
                {notifications.map((notification) => {
                  const copy = notificationCopy(notification)
                  const unread = notification.read_at === null
                  return (
                    <li
                      key={notification.id}
                      className={`flex items-start gap-2 rounded-lg border px-3 py-3 ${
                        unread
                          ? 'border-slate-300 bg-white'
                          : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={busyId === notification.id}
                        onClick={() => void handleOpen(notification)}
                        className="flex min-w-0 flex-1 items-start gap-2 text-left"
                      >
                        <span
                          aria-hidden="true"
                          className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                            unread ? 'bg-sky-600' : 'bg-transparent'
                          }`}
                        />
                        <span className="min-w-0 flex-1 space-y-0.5">
                          {unread ? (
                            <span className="sr-only">Unread: </span>
                          ) : null}
                          <span
                            className={`block text-sm ${
                              unread
                                ? 'font-semibold text-slate-900'
                                : 'text-slate-700'
                            }`}
                          >
                            {copy.title}
                          </span>
                          <span className="block text-sm text-slate-600">
                            {copy.body}
                          </span>
                          <span className="block text-xs text-slate-500">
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
                          className="shrink-0 rounded-lg border border-slate-300 px-2 py-1 text-xs font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50 disabled:opacity-50"
                        >
                          Mark read
                        </button>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
              {notifications.length >= 100 ? (
                <p className="text-xs text-slate-500">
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
