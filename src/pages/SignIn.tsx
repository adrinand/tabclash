import { useEffect } from 'react'
import { Navigate, useLocation } from 'react-router'
import { startUrl } from '../api/auth'
import { useAuth } from '../auth/AuthContext'
import {
  clearRedirect,
  isRememberedFlowPath,
  rememberRedirect,
  safeRedirectTarget,
} from '../auth/redirect'

interface SignInLocationState {
  from?: string
  notice?: string
}

export function SignIn() {
  const { status, error, notice } = useAuth()
  const location = useLocation()
  const state = (location.state ?? {}) as SignInLocationState
  const shownNotice = state.notice ?? notice
  const from = state.from
  // Invite and match-share links need to survive the OIDC round-trip; normal
  // routes keep using router state and leave storage untouched.
  const flowPath =
    typeof from === 'string' && isRememberedFlowPath(from) ? from : null

  useEffect(() => {
    if (status === 'loading') {
      return
    }

    if (status === 'unauthenticated' && flowPath) {
      rememberRedirect(flowPath)
      return
    }

    // Reaching the sign-in screen any other way abandons any earlier invite
    // or share-link flow, so drop its remembered path instead of replaying it
    // later.
    clearRedirect()
  }, [flowPath, status])

  if (status === 'loading') {
    return (
      <main className="flex min-h-dvh items-center justify-center px-4">
        <p role="status" className="text-sm text-slate-500">
          Checking your session…
        </p>
      </main>
    )
  }

  if (status === 'authenticated') {
    return <Navigate to={safeRedirectTarget(from)} replace />
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-8 px-4">
      <header className="space-y-2 text-center">
        <h1 className="text-3xl font-semibold tracking-tight">Tabclash</h1>
        <p className="text-sm text-slate-500">
          Log matches, verify results, track ratings.
        </p>
      </header>

      {shownNotice ? (
        <p
          role="status"
          className="rounded-lg bg-slate-100 px-3 py-2 text-center text-sm text-slate-700"
        >
          {shownNotice}
        </p>
      ) : null}

      {status === 'error' && error ? (
        <p
          role="alert"
          className="rounded-lg bg-red-50 px-3 py-2 text-center text-sm text-red-700"
        >
          {error}
        </p>
      ) : null}

      <section aria-label="Sign in" className="space-y-3">
        <h2 className="text-center text-sm font-medium text-slate-700">
          Sign in to continue
        </h2>
        <a
          href={startUrl('google')}
          className="block rounded-lg border border-slate-300 bg-white px-4 py-3 text-center text-sm font-medium text-slate-900 transition-colors hover:border-slate-400 hover:bg-slate-50"
        >
          Continue with Google
        </a>
        <a
          href={startUrl('slack')}
          className="block rounded-lg border border-slate-300 bg-white px-4 py-3 text-center text-sm font-medium text-slate-900 transition-colors hover:border-slate-400 hover:bg-slate-50"
        >
          Continue with Slack
        </a>
      </section>

      <p className="text-center text-xs text-slate-500">
        We use your name, avatar and verified email. No passwords.
      </p>
    </main>
  )
}
