import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError } from '../api/client'
import {
  getGroup,
  listMembers,
  removeMember,
  updateMemberRole,
} from '../api/groups'
import type { GroupDetail, GroupMember, GroupRole } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { GroupSubNav } from '../components/GroupSubNav'

const ROLE_LABELS: Record<GroupRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  member: 'Member',
}

type State =
  | { status: 'loading' }
  | { status: 'loaded'; group: GroupDetail; members: GroupMember[] }
  | { status: 'error'; message: string }

function canManage(role: GroupRole): boolean {
  return role === 'owner' || role === 'admin'
}

export function GroupMembers() {
  const { id = '' } = useParams()
  const { me, refresh } = useAuth()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [busyUserId, setBusyUserId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    Promise.all([getGroup(id), listMembers(id)]).then(
      ([group, members]) => {
        if (active) {
          setState({ status: 'loaded', group, members })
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
                : 'Could not load the member list.',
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
          Loading members…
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
          to={`/groups/${id}`}
          className="text-sm underline transition-colors hover:text-slate-900"
        >
          Back to the group
        </Link>
      </main>
    )
  }

  const { group, members } = state
  const manage = canManage(group.role)
  const anyBusy = busyUserId !== null

  function updateMembers(updater: (current: GroupMember[]) => GroupMember[]) {
    setState((current) =>
      current.status === 'loaded'
        ? { ...current, members: updater(current.members) }
        : current,
    )
  }

  async function handleRoleChange(member: GroupMember) {
    const nextRole = member.role === 'admin' ? 'member' : 'admin'
    setBusyUserId(member.user_id)
    setActionError(null)

    try {
      await updateMemberRole(group.id, member.user_id, nextRole)
      updateMembers((current) =>
        current.map((item) =>
          item.user_id === member.user_id ? { ...item, role: nextRole } : item,
        ),
      )
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return
      }

      setActionError(
        caught instanceof ApiError
          ? caught.message
          : 'Could not change the member role. Try again.',
      )
    } finally {
      setBusyUserId(null)
    }
  }

  async function handleRemove(member: GroupMember) {
    setBusyUserId(member.user_id)
    setActionError(null)

    try {
      await removeMember(group.id, member.user_id)
      updateMembers((current) =>
        current.filter((item) => item.user_id !== member.user_id),
      )
      setConfirmRemoveId(null)
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return
      }

      setActionError(
        caught instanceof ApiError
          ? caught.message
          : 'Could not remove the member. Try again.',
      )
    } finally {
      setBusyUserId(null)
    }
  }

  return (
    <main className="mx-auto max-w-md space-y-5 px-4 py-6">
      <div>
        <Link
          to={`/groups/${group.id}`}
          className="text-sm text-slate-600 underline transition-colors hover:text-slate-900"
        >
          Back to {group.name}
        </Link>
      </div>

      <GroupSubNav groupID={group.id} role={group.role} />

      <header className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Members</h1>
        <p className="text-sm text-slate-600">
          Everyone in {group.name}. Admins and the owner can change roles and
          remove members.
        </p>
      </header>

      {actionError ? (
        <p role="alert" className="text-sm text-red-600">
          {actionError}
        </p>
      ) : null}

      {members.length === 0 ? (
        <p className="text-sm text-slate-500">No members to show.</p>
      ) : (
        <ul className="space-y-2">
          {members.map((member) => {
            const isSelf = member.user_id === me?.id
            const editable = manage && member.role !== 'owner' && !isSelf
            const busy = busyUserId === member.user_id
            const confirming = confirmRemoveId === member.user_id

            return (
              <li
                key={member.user_id}
                className="space-y-3 rounded-lg border border-slate-200 bg-white px-4 py-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate text-sm font-medium text-slate-900">
                    {member.name}
                    {isSelf ? ' (you)' : ''}
                  </span>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                    {ROLE_LABELS[member.role]}
                  </span>
                </div>

                {editable ? (
                  confirming ? (
                    <div className="space-y-2">
                      <p className="text-sm text-slate-700">
                        Remove {member.name} from the group? Their matches and
                        rating are kept but they disappear from the leaderboard.
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={anyBusy}
                          aria-label={`Confirm removing ${member.name}`}
                          onClick={() => void handleRemove(member)}
                          className="flex-1 rounded-lg bg-red-600 px-3 py-1.5 text-sm font-medium text-white transition-colors enabled:hover:bg-red-700 disabled:opacity-50"
                        >
                          {busy ? 'Removing…' : 'Remove'}
                        </button>
                        <button
                          type="button"
                          disabled={anyBusy}
                          onClick={() => setConfirmRemoveId(null)}
                          className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50 disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={anyBusy}
                        aria-label={
                          member.role === 'admin'
                            ? `Make ${member.name} a member`
                            : `Make ${member.name} an admin`
                        }
                        onClick={() => void handleRoleChange(member)}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50 disabled:opacity-50"
                      >
                        {member.role === 'admin' ? 'Make member' : 'Make admin'}
                      </button>
                      <button
                        type="button"
                        disabled={anyBusy}
                        aria-label={`Remove ${member.name}`}
                        onClick={() => setConfirmRemoveId(member.user_id)}
                        className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-medium text-red-700 transition-colors enabled:hover:bg-red-50 disabled:opacity-50"
                      >
                        Remove
                      </button>
                    </div>
                  )
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}
