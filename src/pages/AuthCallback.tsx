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
import { clearRedirect, consumeRedirect, peekRedirect } from '../auth/redirect'
import { BrandLockup } from '../components/Brand'
import { Icon } from '../components/icons'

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
        const target = consumeRedirect()
        if (target) {
          navigate(target, { replace: true })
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
      <BrandLockup size={38} />
      {error ? (
        <section className="w-full space-y-3 rounded-[24px] border-[1.5px] border-line bg-white p-5 shadow-[0_4px_0_rgba(30,27,75,0.06)]">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-[14px] bg-lose-soft text-lose-ink">
            <Icon name="alert" size={22} />
          </span>
          <p
            role="alert"
            className="rounded-xl border border-lose-border bg-lose-pale px-3 py-2.5 text-sm font-bold text-lose-ink"
          >
            {error}
          </p>
          <Link
            to="/signin"
            replace
            state={retryFrom ? { from: retryFrom } : undefined}
            className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-brand px-4 text-sm font-extrabold text-white shadow-[0_3px_0_#3730A3] transition hover:bg-brand-dark active:translate-y-0.5 active:shadow-none"
          >
            Back to sign in
          </Link>
        </section>
      ) : (
        <p
          role="status"
          className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-brand-border bg-brand-soft px-3.5 py-2 text-xs font-extrabold text-brand-ink"
        >
          <Icon name="refresh" size={14} />
          Finishing sign-in…
        </p>
      )}
    </main>
  )
}
