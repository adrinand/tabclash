import { useState } from 'react'
import { Link, Outlet, useNavigate } from 'react-router'
import { logout } from './api/account'
import { ApiError } from './api/client'
import { useAuth } from './auth/AuthContext'
import { clearRedirect } from './auth/redirect'

export function AppLayout() {
  const { refresh } = useAuth()
  const navigate = useNavigate()
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState<string | null>(null)

  async function handleSignOut() {
    setSigningOut(true)
    setSignOutError(null)

    try {
      await logout()
      clearRedirect()
      await refresh()
      navigate('/signin', { replace: true })
    } catch (caught) {
      setSignOutError(
        caught instanceof ApiError
          ? caught.message
          : 'Could not sign out. Try again.',
      )
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <div className="min-h-dvh bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-md items-center justify-between px-4 py-3">
          <Link to="/" className="text-lg font-semibold tracking-tight">
            Tabclash
          </Link>
          <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
            <Link to="/matches" className="text-sm text-slate-600">
              Matches
            </Link>
            <Link to="/groups" className="text-sm text-slate-600">
              Groups
            </Link>
            <Link to="/profile" className="text-sm text-slate-600">
              Profile
            </Link>
            <button
              type="button"
              disabled={signingOut}
              onClick={() => void handleSignOut()}
              className="text-sm text-slate-600 transition-colors enabled:hover:text-slate-900 disabled:opacity-50"
            >
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        </div>
        {signOutError ? (
          <p
            role="alert"
            className="mx-auto max-w-md px-4 pb-2 text-right text-xs text-red-600"
          >
            {signOutError}
          </p>
        ) : null}
      </header>
      <Outlet />
    </div>
  )
}
