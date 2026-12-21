import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ApiError } from '../api/client'
import { getGroup, removeMember } from '../api/groups'
import type { GroupDetail, GroupRole } from '../api/types'
import { useAuth } from '../auth/AuthContext'

const ROLE_LABELS: Record<GroupRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  member: 'Member',
}

const ROLE_CLASSES: Record<GroupRole, string> = {
  owner: 'bg-amber-50 text-amber-800',
  admin: 'bg-sky-50 text-sky-800',
  member: 'bg-slate-100 text-slate-700',
}

type State =
  | { status: 'loading' }
  | { status: 'loaded'; group: GroupDetail }
  | { status: 'error'; message: string }

function inviteLink(token: string): string {
  return `${window.location.origin}/join/${token}`
}

function canManage(role: GroupRole): boolean {
  return role === 'owner' || role === 'admin'
}

export function GroupPage() {
  const { id = '' } = useParams()
  const { me, refresh } = useAuth()
  const navigate = useNavigate()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>(
    'idle',
  )
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [leaveError, setLeaveError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    getGroup(id).then(
      (group) => {
        if (active) {
          setState({ status: 'loaded', group })
        }
      },
      (caught: unknown) => {
        if (!active) return

        if (caught instanceof ApiError && caught.status === 401) {
          void refresh()
          return
        }

        setState({
          status: 'error',
          message:
            caught instanceof ApiError && caught.status === 404
              ? "This group doesn't exist, or you're not a member."
              : caught instanceof Error
                ? caught.message
                : 'Could not load this group.',
        })
      },
    )

    return () => {
      active = false
    }
  }, [id, refresh])

  if (state.status === 'loading') {
    return (
      <main className="mx-auto max-w-md px-4 py-8">
        <p role="status" className="text-sm text-slate-500">
          Loading the group…
        </p>
      </main>
    )
  }

  if (state.status === 'error') {
    return (
      <main className="mx-auto flex max-w-md flex-col items-start gap-3 px-4 py-8">
        <p role="alert" className="text-sm text-red-600">
          {state.message}
        </p>
        <Link
          to="/"
          className="text-sm underline transition-colors hover:text-slate-900"
        >
          Back to your groups
        </Link>
      </main>
    )
  }

  const { group } = state
  const manage = canManage(group.role)
  const invite = group.invite ? inviteLink(group.invite.token) : null

  async function handleCopy() {
    if (!invite) return

    try {
      await navigator.clipboard.writeText(invite)
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
  }

  async function handleLeave() {
    if (!me) return

    setLeaving(true)
    setLeaveError(null)

    try {
      await removeMember(group.id, me.id)
      navigate('/', { replace: true })
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return
      }

      setLeaveError(
        caught instanceof ApiError
          ? caught.message
          : 'Could not leave the group. Try again.',
      )
    } finally {
      setLeaving(false)
    }
  }

  return (
    <main className="mx-auto max-w-md space-y-6 px-4 py-6">
      <div>
        <Link
          to="/"
          className="text-sm text-slate-600 underline transition-colors hover:text-slate-900"
        >
          Back to groups
        </Link>
      </div>

      <header className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-xl font-semibold tracking-tight">{group.name}</h1>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${ROLE_CLASSES[group.role]}`}
          >
            {ROLE_LABELS[group.role]}
          </span>
        </div>
        {group.description ? (
          <p className="text-sm text-slate-600">{group.description}</p>
        ) : null}
      </header>

      <nav aria-label="Group" className="flex flex-wrap gap-3 text-sm">
        <Link
          to={`/groups/${group.id}/members`}
          className="rounded-lg border border-slate-300 px-3 py-2 font-medium text-slate-900 transition-colors hover:border-slate-400 hover:bg-slate-50"
        >
          Members
        </Link>
        {manage ? (
          <Link
            to={`/groups/${group.id}/settings`}
            className="rounded-lg border border-slate-300 px-3 py-2 font-medium text-slate-900 transition-colors hover:border-slate-400 hover:bg-slate-50"
          >
            Settings
          </Link>
        ) : null}
      </nav>

      <section
        aria-labelledby="invite-heading"
        className="space-y-3 rounded-lg border border-slate-200 bg-white p-4"
      >
        <h2
          id="invite-heading"
          className="text-sm font-semibold text-slate-900"
        >
          Invite link
        </h2>

        {invite ? (
          <>
            <p className="text-xs text-slate-500">
              Anyone signed in who opens this link joins the group as a member.
            </p>
            <input
              readOnly
              aria-label="Invite link URL"
              value={invite}
              onFocus={(event) => event.currentTarget.select()}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-700"
            />
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50"
              >
                Copy link
              </button>
              {copyState === 'copied' ? (
                <span role="status" className="text-xs text-emerald-700">
                  Copied
                </span>
              ) : null}
              {copyState === 'failed' ? (
                <span className="text-xs text-slate-500">
                  Copy failed — select the link above.
                </span>
              ) : null}
            </div>
          </>
        ) : manage ? (
          <>
            <p className="text-sm text-slate-600">
              This group has no active invite link.
            </p>
            <Link
              to={`/groups/${group.id}/settings`}
              className="inline-block rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-900 transition-colors hover:border-slate-400 hover:bg-slate-50"
            >
              Manage invite link
            </Link>
          </>
        ) : (
          <p className="text-sm text-slate-600">
            Ask an admin for an invite link to share this group.
          </p>
        )}
      </section>

      <section className="rounded-lg border border-dashed border-slate-300 px-4 py-3">
        <p className="text-sm text-slate-500">
          Matches and the group leaderboard arrive in a later update.
        </p>
      </section>

      {group.role === 'owner' ? (
        <p className="text-xs text-slate-500">
          You own this group. Transfer ownership from the settings page before
          leaving.
        </p>
      ) : (
        <section
          aria-labelledby="leave-heading"
          className="space-y-3 rounded-lg border border-slate-200 bg-white p-4"
        >
          <h2
            id="leave-heading"
            className="text-sm font-semibold text-slate-900"
          >
            Leave group
          </h2>
          <p className="text-xs text-slate-600">
            Your matches and rating are kept, and rejoining with an invite link
            restores your place on the leaderboard.
          </p>

          {leaveError ? (
            <p role="alert" className="text-sm text-red-600">
              {leaveError}
            </p>
          ) : null}

          {confirmLeave ? (
            <div className="space-y-3">
              <p className="text-sm text-slate-900">Leave {group.name}?</p>
              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={leaving}
                  onClick={() => void handleLeave()}
                  className="flex-1 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors enabled:hover:bg-red-700 disabled:opacity-50"
                >
                  {leaving ? 'Leaving…' : 'Leave group'}
                </button>
                <button
                  type="button"
                  disabled={leaving}
                  onClick={() => setConfirmLeave(false)}
                  className="flex-1 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmLeave(true)}
              className="rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-700 transition-colors enabled:hover:bg-red-50"
            >
              Leave group
            </button>
          )}
        </section>
      )}
    </main>
  )
}
