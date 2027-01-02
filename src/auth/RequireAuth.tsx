import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from './AuthContext'

export function RequireAuth() {
  const { status, error, refresh } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return (
      <main className="flex min-h-dvh items-center justify-center px-4">
        <p role="status" className="text-sm font-semibold text-muted">
          Checking your session…
        </p>
      </main>
    )
  }

  if (status === 'error') {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <p
          role="alert"
          className="w-full rounded-2xl border border-lose-border bg-lose-pale px-4 py-3 text-sm font-bold text-lose-ink"
        >
          {error ?? 'Could not check your session.'}
        </p>
        <button
          type="button"
          onClick={() => void refresh()}
          className="rounded-xl bg-brand px-4 py-2 text-sm font-extrabold text-white shadow-[0_3px_0_#3730A3] transition enabled:hover:bg-brand-dark enabled:active:translate-y-0.5 enabled:active:shadow-none disabled:opacity-50"
        >
          Try again
        </button>
      </main>
    )
  }

  if (status === 'unauthenticated') {
    return (
      <Navigate
        to="/signin"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    )
  }

  return <Outlet />
}
