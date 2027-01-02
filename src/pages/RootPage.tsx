import { useAuth } from '../auth/AuthContext'
import { AppLayout } from '../App'
import { Home } from './Home'
import { Landing } from './Landing'

export function RootPage() {
  const { status, error, refresh } = useAuth()

  if (status === 'loading') {
    return (
      <main className="flex min-h-dvh items-center justify-center px-4 bg-chalk">
        <p role="status" className="text-sm font-bold text-muted">
          Checking your session…
        </p>
      </main>
    )
  }

  if (status === 'error') {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center bg-chalk">
        <p role="alert" className="text-sm font-bold text-lose-ink">
          {error ?? 'Could not check your session.'}
        </p>
        <button
          type="button"
          onClick={() => void refresh()}
          className="rounded-xl bg-brand px-4 py-2 text-sm font-extrabold text-white shadow-[0_3px_0_#3730A3] transition enabled:hover:bg-brand-dark"
        >
          Try again
        </button>
      </main>
    )
  }

  if (status === 'unauthenticated') {
    return <Landing />
  }

  return (
    <AppLayout>
      <Home />
    </AppLayout>
  )
}
