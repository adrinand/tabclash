import { Link } from 'react-router'

export function Home() {
  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <section className="space-y-5 rounded-lg border border-slate-200 bg-white p-5">
        <header className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">Play</h1>
          <p className="text-sm text-slate-600">
            Start a group match or a general match and fill the open slots with
            a share link.
          </p>
        </header>
        <Link
          to="/matches/new"
          className="block rounded-lg bg-slate-900 px-4 py-3 text-center text-sm font-medium text-white transition-colors hover:bg-slate-800"
        >
          New match
        </Link>
      </section>
    </main>
  )
}
