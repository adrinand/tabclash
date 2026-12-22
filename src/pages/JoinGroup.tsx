import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ApiError } from '../api/client'
import { joinGroup } from '../api/groups'
import { useAuth } from '../auth/AuthContext'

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
      <main className="mx-auto flex min-h-dvh max-w-md items-center justify-center px-4">
        <p role="status" className="text-sm text-slate-500">
          Joining the group…
        </p>
      </main>
    )
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-4 px-4">
      <h1 className="text-xl font-semibold tracking-tight">
        Could not join group
      </h1>
      <p role="alert" className="text-sm text-red-600">
        {state.message}
      </p>
      <Link
        to="/groups"
        replace
        className="text-sm underline transition-colors hover:text-slate-900"
      >
        Back to your groups
      </Link>
    </main>
  )
}
