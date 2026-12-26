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
import { getMe, setTimezone } from '../api/account'
import { ApiError } from '../api/client'
import { resetStreakRequest } from '../api/engagement'
import type { Me } from '../api/types'
import { detectBrowserTimezone, hasChosenTimezone } from './preferences'

export type AuthStatus =
  'loading' | 'authenticated' | 'unauthenticated' | 'error'

export interface PendingMerge {
  token: string
  email: string
}

interface AuthContextValue {
  status: AuthStatus
  me: Me | null
  error: string | null
  notice: string | null
  pendingMerge: PendingMerge | null
  refresh: () => Promise<void>
  updateMe: (me: Me) => void
  clearSession: (notice?: string) => void
  startMerge: (merge: PendingMerge) => void
  clearMerge: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

async function withDetectedTimezone(nextMe: Me): Promise<Me> {
  if (nextMe.timezone !== 'UTC' || hasChosenTimezone(nextMe.id)) {
    return nextMe
  }
  const browserZone = detectBrowserTimezone()
  if (
    !browserZone ||
    browserZone === 'UTC' ||
    browserZone === 'Etc/UTC' ||
    browserZone === nextMe.timezone
  ) {
    return nextMe
  }
  try {
    return await setTimezone(browserZone)
  } catch {
    return nextMe
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [me, setMe] = useState<Me | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [pendingMerge, setPendingMerge] = useState<PendingMerge | null>(null)
  const requestSeq = useRef(0)
  const statusRef = useRef<AuthStatus>('loading')

  const changeStatus = useCallback((next: AuthStatus) => {
    statusRef.current = next
    setStatus(next)
  }, [])

  const applyLoaded = useCallback(
    (nextMe: Me) => {
      resetStreakRequest()
      setMe(nextMe)
      setError(null)
      setNotice(null)
      changeStatus('authenticated')
    },
    [changeStatus],
  )

  const applyFailed = useCallback(
    (caught: unknown) => {
      resetStreakRequest()
      setMe(null)

      if (caught instanceof ApiError && caught.status === 401) {
        changeStatus('unauthenticated')
        return
      }

      setError(
        caught instanceof Error
          ? caught.message
          : 'Could not check your session.',
      )
      changeStatus('error')
    },
    [changeStatus],
  )

  const loadMe = useCallback(async () => {
    const seq = ++requestSeq.current

    try {
      const nextMe = await withDetectedTimezone(await getMe())

      if (seq === requestSeq.current) {
        applyLoaded(nextMe)
      }
    } catch (caught) {
      if (seq === requestSeq.current) {
        applyFailed(caught)
      }
    }
  }, [applyFailed, applyLoaded])

  const refresh = useCallback(async () => {
    changeStatus('loading')
    setError(null)
    await loadMe()
  }, [changeStatus, loadMe])

  useEffect(() => {
    let active = true
    const seq = ++requestSeq.current

    getMe().then(
      async (loadedMe) => {
        const nextMe = await withDetectedTimezone(loadedMe)
        if (active && seq === requestSeq.current) applyLoaded(nextMe)
      },
      (caught: unknown) => {
        if (active && seq === requestSeq.current) applyFailed(caught)
      },
    )

    return () => {
      active = false
    }
  }, [applyFailed, applyLoaded])

  const startMerge = useCallback((merge: PendingMerge) => {
    setPendingMerge(merge)
  }, [])

  const clearMerge = useCallback(() => {
    setPendingMerge(null)
  }, [])

  const updateMe = useCallback(
    (nextMe: Me) => {
      if (statusRef.current !== 'authenticated') {
        return
      }

      requestSeq.current += 1
      applyLoaded(nextMe)
    },
    [applyLoaded],
  )

  const clearSession = useCallback(
    (nextNotice?: string) => {
      requestSeq.current += 1
      resetStreakRequest()
      setMe(null)
      setError(null)
      setPendingMerge(null)
      changeStatus('unauthenticated')
      setNotice(nextNotice ?? null)
    },
    [changeStatus],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      me,
      error,
      notice,
      pendingMerge,
      refresh,
      updateMe,
      clearSession,
      startMerge,
      clearMerge,
    }),
    [
      status,
      me,
      error,
      notice,
      pendingMerge,
      refresh,
      updateMe,
      clearSession,
      startMerge,
      clearMerge,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)

  if (!value) {
    throw new Error('useAuth must be used inside AuthProvider')
  }

  return value
}
