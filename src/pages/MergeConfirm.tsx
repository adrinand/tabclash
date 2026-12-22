import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { confirmMerge, declineMerge } from '../api/auth'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { clearRedirect, consumeRedirectTarget } from '../auth/redirect'

export function MergeConfirm() {
  const { pendingMerge, clearMerge, refresh } = useAuth()
  const navigate = useNavigate()
  // Snapshot the token on mount so clearing the pending merge cannot race with
  // navigation and trigger the "no token" redirect.
  const [merge] = useState(pendingMerge)
  const [submitting, setSubmitting] = useState<'confirm' | 'decline' | null>(
    null,
  )
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    return () => {
      clearMerge()
    }
  }, [clearMerge])

  if (!merge) {
    return <Navigate to="/signin" replace />
  }

  const { token, email } = merge

  async function handleConfirm() {
    setSubmitting('confirm')
    setError(null)

    try {
      await confirmMerge(token)
      clearMerge()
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

      navigate('/profile', {
        replace: true,
        state: {
          notice: 'Accounts merged. Both sign-in providers are now linked.',
        },
      })
    } catch (caught) {
      clearMerge()
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'Could not merge the accounts. Try signing in again.',
      )
      setSubmitting(null)
    }
  }

  async function handleDecline() {
    setSubmitting('decline')
    setError(null)

    try {
      await declineMerge(token)
      clearMerge()
      clearRedirect()
      navigate('/signin', {
        replace: true,
        state: {
          notice: 'Sign-in cancelled. Your existing account was not changed.',
        },
      })
    } catch (caught) {
      clearMerge()
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'Could not cancel sign-in. Try signing in again.',
      )
      setSubmitting(null)
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-4">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          Merge your accounts?
        </h1>
        <p className="text-sm text-slate-600">
          We found an existing Tabclash account with the email{' '}
          <span className="font-medium text-slate-900">{email}</span>. Sign in
          with this identity and merge it into that account?
        </p>
      </header>

      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      ) : null}

      <div className="space-y-3">
        <button
          type="button"
          disabled={submitting !== null}
          onClick={() => void handleConfirm()}
          className="block w-full rounded-lg bg-slate-900 px-4 py-3 text-sm font-medium text-white transition-colors enabled:hover:bg-slate-800 disabled:opacity-50"
        >
          {submitting === 'confirm' ? 'Merging…' : 'Merge and sign in'}
        </button>
        <button
          type="button"
          disabled={submitting !== null}
          onClick={() => void handleDecline()}
          className="block w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50 disabled:opacity-50"
        >
          {submitting === 'decline' ? 'Cancelling…' : 'Cancel sign-in'}
        </button>
      </div>

      <p className="text-xs text-slate-500">
        Cancelling leaves your existing account unchanged and creates no new
        account.
      </p>

      {error ? (
        <Link
          to="/signin"
          replace
          onClick={() => clearMerge()}
          className="text-center text-sm underline transition-colors hover:text-slate-900"
        >
          Back to sign in
        </Link>
      ) : null}
    </main>
  )
}
