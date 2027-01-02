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
import { BrandLockup } from '../components/Brand'
import { GoogleIcon, Icon, SlackIcon } from '../components/icons'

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
  // Invite and match links need to survive the OIDC round-trip; normal routes
  // keep using router state and leave storage untouched.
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
    // or match-link flow, so drop its remembered path instead of replaying it
    // later.
    clearRedirect()
  }, [flowPath, status])

  if (status === 'loading') {
    return (
      <main className="flex min-h-dvh items-center justify-center px-4 bg-chalk">
        <p role="status" className="text-sm font-bold text-muted">
          Checking your session…
        </p>
      </main>
    )
  }

  if (status === 'authenticated') {
    return <Navigate to={safeRedirectTarget(from)} replace />
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-7 px-4 py-10">
      <header className="flex flex-col items-center gap-3 text-center">
        <BrandLockup size={72} />
        <h1 className="sr-only">Tabclash</h1>
        <p className="text-sm font-bold text-muted">
          Log matches, verify results, track ratings.
        </p>
      </header>

      {shownNotice ? (
        <p
          role="status"
          className="rounded-2xl border-[1.5px] border-brand-border bg-brand-soft px-3.5 py-2.5 text-center text-sm font-bold text-brand-ink"
        >
          {shownNotice}
        </p>
      ) : null}

      {status === 'error' && error ? (
        <p
          role="alert"
          className="rounded-2xl border-[1.5px] border-lose-border bg-lose-soft px-3.5 py-2.5 text-center text-sm font-bold text-lose-ink"
        >
          {error}
        </p>
      ) : null}

      <section
        aria-label="Sign in"
        className="flex flex-col gap-3 rounded-3xl border-[1.5px] border-line bg-white p-5 shadow-[0_4px_0_rgba(30,27,75,0.06)]"
      >
        <h2 className="text-center font-display text-[17px] font-bold text-ink">
          Sign in to continue
        </h2>
        <a
          href={startUrl('google')}
          className="flex h-12 items-center justify-center gap-2.5 rounded-[15px] border-[1.5px] border-line-strong bg-white px-4 text-sm font-black text-ink shadow-[0_3px_0_#EAE2D3] transition hover:bg-sand active:translate-y-0.5 active:shadow-none"
        >
          <GoogleIcon size={20} />
          Continue with Google
        </a>
        <a
          href={startUrl('slack')}
          className="flex h-12 items-center justify-center gap-2.5 rounded-[15px] border-[1.5px] border-line-strong bg-white px-4 text-sm font-black text-ink shadow-[0_3px_0_#EAE2D3] transition hover:bg-sand active:translate-y-0.5 active:shadow-none"
        >
          <SlackIcon size={20} />
          Continue with Slack
        </a>
      </section>

      <p className="flex items-center justify-center gap-1.5 text-center text-xs font-bold text-muted">
        <Icon name="lock" size={13} className="text-tt" />
        We use your name, avatar and verified email. No passwords.
      </p>
    </main>
  )
}
