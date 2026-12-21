import { useEffect, useRef, useState } from 'react'
import {
  Link,
  Navigate,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router'
import { completeSignIn, isAuthProvider } from '../api/auth'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import {
  clearRedirect,
  consumeRedirectTarget,
  peekRedirect,
} from '../auth/redirect'

function errorMessage(caught: unknown): string {
  if (caught instanceof ApiError) {
    if (caught.status === 429) {
      return 'Too many sign-in attempts. Wait a moment and try again.'
    }

    return caught.message
  }

  return 'Could not complete sign-in. Try again.'
}

export function AuthCallback() {
  const { provider } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { refresh, startMerge } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const startedRef = useRef(false)

  const providerError = searchParams.get('error')
  const code = searchParams.get('code') ?? ''
  const state = searchParams.get('state') ?? ''
  const hasParams = code.length > 0 && state.length > 0

  useEffect(() => {
    if (providerError || !hasParams) {
      clearRedirect()
    }
  }, [hasParams, providerError])

  useEffect(() => {
    if (
      !isAuthProvider(provider) ||
      providerError ||
      !hasParams ||
      startedRef.current
    ) {
      return
    }

    startedRef.current = true

    void (async () => {
      try {
        const result = await completeSignIn(provider, code, state)

        if (result.status === 'merge_required') {
          startMerge({ token: result.mergeToken, email: result.email })
          navigate('/auth/merge', { replace: true })
          return
        }

        await refresh()
        const target = consumeRedirectTarget()
        if (target) {
          navigate(target.path, {
            replace: true,
            state: target.autoJoinSide
              ? { autoJoinSide: target.autoJoinSide }
              : undefined,
          })
          return
        }

        navigate('/', { replace: true })
      } catch (caught) {
        // Keep a remembered invite path so the user can retry sign-in and land
        // back on the invitation.
        setError(errorMessage(caught))
      }
    })()
  }, [
    code,
    hasParams,
    navigate,
    provider,
    providerError,
    refresh,
    startMerge,
    state,
  ])

  if (!isAuthProvider(provider)) {
    return <Navigate to="/signin" replace />
  }

  if (providerError) {
    return (
      <Navigate
        to="/signin"
        replace
        state={{
          notice: 'Sign-in was cancelled before it finished. Try again.',
        }}
      />
    )
  }

  if (!hasParams) {
    return <Navigate to="/signin" replace />
  }

  const retryFrom = error ? peekRedirect() : null

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      {error ? (
        <>
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
          <Link
            to="/signin"
            replace
            state={retryFrom ? { from: retryFrom } : undefined}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800"
          >
            Back to sign in
          </Link>
        </>
      ) : (
        <p role="status" className="text-sm text-slate-500">
          Finishing sign-in…
        </p>
      )}
    </main>
  )
}
