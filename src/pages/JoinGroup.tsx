import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ApiError } from '../api/client'
import { joinGroup } from '../api/groups'
import { useAuth } from '../auth/AuthContext'
import { BrandLockup } from '../components/Brand'
import { Icon } from '../components/icons'

type State = { status: 'joining' } | { status: 'error'; message: string }

function joinErrorMessage(caught: unknown): string {
  if (caught instanceof ApiError) {
    if (caught.status === 404) {
      return 'This invite link is invalid or no longer active.'
    }

    if (caught.status === 429) {
      return 'Too many attempts to join. Wait a moment and try again.'
    }

    return caught.message
  }

  return 'Could not join the group. Try again.'
}

export function JoinGroup() {
  const { token = '' } = useParams()
  return <JoinGroupForToken key={token} token={token} />
}

function JoinGroupForToken({ token }: { token: string }) {
  const { refresh } = useAuth()
  const navigate = useNavigate()
  const [state, setState] = useState<State>({ status: 'joining' })
  const startedRef = useRef(false)

  useEffect(() => {
    if (startedRef.current) {
      return
    }

    startedRef.current = true

    void (async () => {
      try {
        const group = await joinGroup(token)
        navigate(`/groups/${group.id}`, { replace: true })
      } catch (caught) {
        if (caught instanceof ApiError && caught.status === 401) {
          await refresh()
          return
        }

        setState({ status: 'error', message: joinErrorMessage(caught) })
      }
    })()
  }, [navigate, refresh, token])

  if (state.status === 'joining') {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4">
        <BrandLockup size={38} />
        <p
          role="status"
          className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-brand-border bg-brand-soft px-3.5 py-2 text-xs font-extrabold text-brand-ink"
        >
          <Icon name="users" size={14} />
          Joining the group…
        </p>
      </main>
    )
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4">
      <BrandLockup size={36} className="mb-2" />
      <section className="space-y-4 rounded-[24px] border-[1.5px] border-line bg-white p-5 shadow-[0_4px_0_rgba(30,27,75,0.06)]">
        <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-lose-soft text-lose-ink">
          <Icon name="alert" size={22} />
        </span>
        <div className="space-y-2">
          <h1 className="font-display text-[24px] leading-tight font-bold tracking-tight text-ink">
            Could not join group
          </h1>
          <p
            role="alert"
            className="rounded-xl border border-lose-border bg-lose-pale px-3 py-2.5 text-sm font-bold text-lose-ink"
          >
            {state.message}
          </p>
        </div>
        <Link
          to="/groups"
          replace
          className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-brand px-4 text-sm font-extrabold text-white shadow-[0_3px_0_#3730A3] transition hover:bg-brand-dark active:translate-y-0.5 active:shadow-none"
        >
          Back to your groups
        </Link>
      </section>
    </main>
  )
}
