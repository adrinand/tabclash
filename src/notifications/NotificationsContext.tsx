import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { listNotifications, markNotificationRead } from '../api/engagement'
import { ApiError } from '../api/client'
import type { AppNotification } from '../api/types'
import { useAuth } from '../auth/AuthContext'

interface NotificationsContextValue {
  notifications: AppNotification[]
  loaded: boolean
  loading: boolean
  error: string | null
  unreadCount: number
  refresh: () => Promise<void>
  markRead: (id: string) => Promise<void>
}

const NotificationsContext = createContext<NotificationsContextValue | null>(
  null,
)

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { refresh: refreshAuth } = useAuth()
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [loaded, setLoaded] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const requestSeq = useRef(0)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const refresh = useCallback(async () => {
    const seq = ++requestSeq.current
    setLoading(true)
    setError(null)

    try {
      const items = await listNotifications(100)
      if (!mountedRef.current || seq !== requestSeq.current) return
      setNotifications(items)
      setLoaded(true)
    } catch (caught) {
      if (!mountedRef.current || seq !== requestSeq.current) return
      if (caught instanceof ApiError && caught.status === 401) {
        await refreshAuth()
        return
      }
      setLoaded(true)
      setError(
        caught instanceof Error
          ? caught.message
          : 'Could not load notifications.',
      )
    } finally {
      if (mountedRef.current && seq === requestSeq.current) {
        setLoading(false)
      }
    }
  }, [refreshAuth])

  useEffect(() => {
    let active = true
    const seq = ++requestSeq.current

    listNotifications(100).then(
      (items) => {
        if (!active || seq !== requestSeq.current) return
        setNotifications(items)
        setLoaded(true)
        setLoading(false)
      },
      (caught: unknown) => {
        if (!active || seq !== requestSeq.current) return
        if (caught instanceof ApiError && caught.status === 401) {
          void refreshAuth()
          return
        }
        setLoaded(true)
        setLoading(false)
        setError(
          caught instanceof Error
            ? caught.message
            : 'Could not load notifications.',
        )
      },
    )

    return () => {
      active = false
    }
  }, [refreshAuth])

  const markRead = useCallback(
    async (id: string) => {
      try {
        await markNotificationRead(id)
      } catch (caught) {
        if (caught instanceof ApiError && caught.status === 401) {
          await refreshAuth()
        }
        throw caught
      }

      setNotifications((current) =>
        current.map((item) =>
          item.id === id && item.read_at === null
            ? { ...item, read_at: new Date().toISOString() }
            : item,
        ),
      )
    },
    [refreshAuth],
  )

  const unreadCount = useMemo(
    () => notifications.filter((item) => item.read_at === null).length,
    [notifications],
  )

  const value = useMemo<NotificationsContextValue>(
    () => ({
      notifications,
      loaded,
      loading,
      error,
      unreadCount,
      refresh,
      markRead,
    }),
    [error, loaded, loading, markRead, notifications, refresh, unreadCount],
  )

  return (
    <NotificationsContext.Provider value={value}>
      {children}
    </NotificationsContext.Provider>
  )
}

export function useNotifications(): NotificationsContextValue {
  const value = useContext(NotificationsContext)
  if (!value) {
    throw new Error(
      'useNotifications must be used inside NotificationsProvider',
    )
  }
  return value
}
