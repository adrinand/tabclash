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
import { getMe } from '../api/account'
import { ApiError } from '../api/client'
import type { Me } from '../api/types'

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
  pendingMerge: PendingMerge | null
  refresh: () => Promise<void>
  startMerge: (merge: PendingMerge) => void
  clearMerge: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [me, setMe] = useState<Me | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pendingMerge, setPendingMerge] = useState<PendingMerge | null>(null)
  const requestSeq = useRef(0)

  const applyLoaded = useCallback((nextMe: Me) => {
    setMe(nextMe)
    setError(null)
    setStatus('authenticated')
  }, [])

  const applyFailed = useCallback((caught: unknown) => {
    setMe(null)

    if (caught instanceof ApiError && caught.status === 401) {
      setStatus('unauthenticated')
      return
    }

    setError(
      caught instanceof Error
        ? caught.message
        : 'Could not check your session.',
    )
    setStatus('error')
  }, [])

  const loadMe = useCallback(async () => {
    const seq = ++requestSeq.current

    try {
      const nextMe = await getMe()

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
    setStatus('loading')
    setError(null)
    await loadMe()
  }, [loadMe])

  useEffect(() => {
    let active = true
    const seq = ++requestSeq.current

    getMe().then(
      (nextMe) => {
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

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      me,
      error,
      pendingMerge,
      refresh,
      startMerge,
      clearMerge,
    }),
    [status, me, error, pendingMerge, refresh, startMerge, clearMerge],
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
