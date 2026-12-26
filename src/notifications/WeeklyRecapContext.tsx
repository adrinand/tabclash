import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { getRecap, getStreak } from '../api/engagement'
import { ApiError } from '../api/client'
import type { Recap } from '../api/types'
import { useAuth } from '../auth/AuthContext'

const RECAP_SEEN_KEY_PREFIX = 'tabclash:recap-seen-week:'

interface WeeklyRecapContextValue {
  recap: Recap | null
  visible: boolean
  loading: boolean
  error: string | null
  openRecap: () => void
  closeRecap: () => void
  retry: () => void
}

const WeeklyRecapContext = createContext<WeeklyRecapContextValue | null>(null)

function seenKey(userID: string): string {
  return `${RECAP_SEEN_KEY_PREFIX}${userID}`
}

function readSeenWeek(userID: string): string | null {
  try {
    return localStorage.getItem(seenKey(userID))
  } catch {
    return null
  }
}

function writeSeenWeek(userID: string, weekStart: string) {
  try {
    localStorage.setItem(seenKey(userID), weekStart)
  } catch {
    // Storage can be unavailable; the recap simply remains reopenable.
  }
}

export function previousWeekDate(weekStart: string): string {
  const [year = 1970, month = 1, day = 1] = weekStart
    .split('-')
    .map((part) => Number(part))
  const date = new Date(Date.UTC(year, month - 1, day))
  date.setUTCDate(date.getUTCDate() - 7)
  return date.toISOString().slice(0, 10)
}

export function hasRecapActivity(recap: Recap): boolean {
  return (
    recap.matches > 0 ||
    recap.xp_earned !== 0 ||
    recap.rating_deltas.length > 0 ||
    recap.achievements.length > 0 ||
    recap.best_win !== null ||
    recap.nemesis_changes.length > 0
  )
}

export function WeeklyRecapProvider({ children }: { children: ReactNode }) {
  const { me, refresh: refreshAuth } = useAuth()
  const userID = me?.id ?? ''
  const [recap, setRecap] = useState<Recap | null>(null)
  const [visible, setVisible] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [currentWeek, setCurrentWeek] = useState<string | null>(null)

  const loadRecap = useCallback(
    async (manual: boolean) => {
      setLoading(true)
      setError(null)
      if (manual) {
        setVisible(true)
      }

      try {
        const streak = await getStreak()
        setCurrentWeek(streak.week_start)
        const previous = previousWeekDate(streak.week_start)
        const next = await getRecap(previous)
        setRecap(next)

        if (!manual) {
          if (userID) writeSeenWeek(userID, streak.week_start)
          if (!hasRecapActivity(next)) {
            setVisible(false)
            return
          }
          setVisible(true)
        }
      } catch (caught) {
        if (caught instanceof ApiError && caught.status === 401) {
          await refreshAuth()
          return
        }
        if (manual) {
          setError(
            caught instanceof Error
              ? caught.message
              : 'Could not load last week’s recap.',
          )
        }
      } finally {
        setLoading(false)
      }
    },
    [refreshAuth, userID],
  )

  useEffect(() => {
    let active = true
    if (!userID) {
      return
    }

    async function checkStartOfWeek() {
      try {
        const streak = await getStreak()
        if (!active || readSeenWeek(userID) === streak.week_start) return
        setCurrentWeek(streak.week_start)
        const next = await getRecap(previousWeekDate(streak.week_start))
        if (!active) return
        writeSeenWeek(userID, streak.week_start)
        if (hasRecapActivity(next)) {
          setRecap(next)
          setVisible(true)
        }
      } catch (caught) {
        if (caught instanceof ApiError && caught.status === 401) {
          await refreshAuth()
        }
      }
    }

    void checkStartOfWeek()

    return () => {
      active = false
    }
  }, [refreshAuth, userID])

  const closeRecap = useCallback(() => {
    setVisible(false)
    if (userID && currentWeek) {
      writeSeenWeek(userID, currentWeek)
    }
  }, [currentWeek, userID])

  const openRecap = useCallback(() => {
    void loadRecap(true)
  }, [loadRecap])

  const retry = useCallback(() => {
    void loadRecap(true)
  }, [loadRecap])

  const value = useMemo<WeeklyRecapContextValue>(
    () => ({
      recap,
      visible,
      loading,
      error,
      openRecap,
      closeRecap,
      retry,
    }),
    [closeRecap, error, loading, openRecap, recap, retry, visible],
  )

  return (
    <WeeklyRecapContext.Provider value={value}>
      {children}
    </WeeklyRecapContext.Provider>
  )
}

export function useWeeklyRecap(): WeeklyRecapContextValue {
  const value = useContext(WeeklyRecapContext)
  if (!value) {
    throw new Error('useWeeklyRecap must be used inside WeeklyRecapProvider')
  }
  return value
}
