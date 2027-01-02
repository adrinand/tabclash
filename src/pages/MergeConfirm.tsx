import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { confirmMerge, declineMerge } from '../api/auth'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { clearRedirect, consumeRedirect } from '../auth/redirect'
import { BrandLockup } from '../components/Brand'
import { Icon } from '../components/icons'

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
      const target = consumeRedirect()

      if (target) {
        navigate(target, { replace: true })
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
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-4">
      <BrandLockup size={36} />
      <section className="space-y-5 rounded-[24px] border-[1.5px] border-line bg-white p-5 shadow-[0_4px_0_rgba(30,27,75,0.06)]">
        <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-brand-soft text-brand-ink">
          <Icon name="users" size={22} />
        </span>
        <header className="space-y-2">
          <h1 className="font-display text-[24px] leading-tight font-bold tracking-tight text-ink">
            Merge your accounts?
          </h1>
          <p className="text-sm font-semibold text-muted">
            We found an existing Tabclash account with the email{' '}
            <span className="font-extrabold text-ink">{email}</span>. Sign in
            with this identity and merge it into that account?
          </p>
        </header>

        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-lose-border bg-lose-pale px-3 py-2.5 text-sm font-bold text-lose-ink"
          >
            {error}
          </p>
        ) : null}

        <div className="space-y-3">
          <button
            type="button"
            disabled={submitting !== null}
            onClick={() => void handleConfirm()}
            className="block h-12 w-full rounded-xl bg-brand px-4 text-sm font-extrabold text-white shadow-[0_3px_0_#3730A3] transition enabled:hover:bg-brand-dark enabled:active:translate-y-0.5 enabled:active:shadow-none disabled:opacity-50"
          >
            {submitting === 'confirm' ? 'Merging…' : 'Merge and sign in'}
          </button>
          <button
            type="button"
            disabled={submitting !== null}
            onClick={() => void handleDecline()}
            className="block h-12 w-full rounded-xl border-[1.5px] border-line-strong bg-white px-4 text-sm font-extrabold text-ink shadow-[0_2px_0_#EAE2D3] transition enabled:hover:bg-sand enabled:active:translate-y-0.5 enabled:active:shadow-none disabled:opacity-50"
          >
            {submitting === 'decline' ? 'Cancelling…' : 'Cancel sign-in'}
          </button>
        </div>

        <p className="text-xs font-semibold text-muted">
          Cancelling leaves your existing account unchanged and creates no new
          account.
        </p>

        {error ? (
          <Link
            to="/signin"
            replace
            onClick={() => clearMerge()}
            className="block text-center text-sm font-extrabold text-brand-ink underline underline-offset-2 transition-colors hover:text-brand-dark"
          >
            Back to sign in
          </Link>
        ) : null}
      </section>
    </main>
  )
}
