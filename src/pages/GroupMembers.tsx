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
import { Icon } from '../components/icons'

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

const AVATAR_TONES = [
  'bg-foos-soft text-foos-ink',
  'bg-tt-soft text-tt-ink',
  'bg-brand-soft text-brand-ink',
  'bg-gold-soft text-gold-ink',
  'bg-violet-soft text-violet-ink',
]

function avatarTone(id: string): string {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) % 997
  return AVATAR_TONES[hash % AVATAR_TONES.length] ?? AVATAR_TONES[0]
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  const first = parts[0][0] ?? ''
  const last = parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : ''
  return `${first}${last}`.toUpperCase()
}

const ROLE_CHIP: Record<GroupRole, string> = {
  owner: 'bg-gold-soft text-gold-ink border-gold-border',
  admin: 'bg-brand-soft text-brand-ink border-brand-border',
  member: 'bg-neutral-soft text-neutral-ink border-line',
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
        <p role="status" className="text-sm font-semibold text-muted">
          Loading members…
        </p>
      </main>
    )
  }

  if (state.status === 'error') {
    return (
      <main className="mx-auto flex max-w-md flex-col items-start gap-3 px-4 py-8">
        <p
          role="alert"
          className="w-full rounded-2xl border border-lose-border bg-lose-pale px-4 py-3 text-sm font-bold text-lose-ink"
        >
          {state.message}
        </p>
        <Link
          to={`/groups/${id}`}
          className="inline-flex items-center gap-1 text-sm font-extrabold text-brand-ink"
        >
          <Icon name="arrowLeft" size={14} />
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
    <main className="mx-auto max-w-md space-y-4 px-4 py-6">
      <Link
        to={`/groups/${group.id}`}
        className="inline-flex items-center gap-1 text-xs font-extrabold text-brand-ink"
      >
        <Icon name="arrowLeft" size={13} />
        Back to {group.name}
      </Link>

      <GroupSubNav groupID={group.id} role={group.role} />

      <header className="space-y-1">
        <h1 className="font-display text-[26px] leading-tight font-bold tracking-tight text-ink">
          Members
        </h1>
        <p className="text-xs font-semibold text-muted">
          Everyone in {group.name}. Admins and the owner can change roles and
          remove members.
        </p>
      </header>

      {actionError ? (
        <p
          role="alert"
          className="rounded-xl border border-lose-border bg-lose-pale px-3 py-2 text-sm font-bold text-lose-ink"
        >
          {actionError}
        </p>
      ) : null}

      {members.length === 0 ? (
        <p className="text-sm font-semibold text-muted">No members to show.</p>
      ) : (
        <ul className="space-y-2.5">
          {members.map((member) => {
            const isSelf = member.user_id === me?.id
            const editable = manage && member.role !== 'owner' && !isSelf
            const busy = busyUserId === member.user_id
            const confirming = confirmRemoveId === member.user_id

            return (
              <li
                key={member.user_id}
                className="space-y-3 rounded-[18px] border-[1.5px] border-line bg-white px-3.5 py-3 shadow-[0_2px_0_rgba(30,27,75,0.03)]"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    {member.avatar ? (
                      <img
                        src={member.avatar}
                        alt=""
                        className="h-9 w-9 shrink-0 rounded-full border-2 border-white object-cover shadow-sm"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-white text-[11px] font-black shadow-sm ${avatarTone(member.user_id)}`}
                      >
                        {initials(member.name)}
                      </span>
                    )}
                    <span className="min-w-0 truncate text-sm font-extrabold text-ink">
                      {member.name}
                      {isSelf ? ' (you)' : ''}
                    </span>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-extrabold ${ROLE_CHIP[member.role]}`}
                  >
                    <Icon
                      name={
                        member.role === 'owner'
                          ? 'star'
                          : member.role === 'admin'
                            ? 'shield'
                            : 'user'
                      }
                      size={10}
                    />
                    {ROLE_LABELS[member.role]}
                  </span>
                </div>

                {editable ? (
                  confirming ? (
                    <div className="space-y-2 rounded-xl bg-lose-pale p-3">
                      <p className="text-sm font-semibold text-ink">
                        Remove {member.name} from the group? Their matches and
                        rating are kept but they disappear from the leaderboard.
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={anyBusy}
                          aria-label={`Confirm removing ${member.name}`}
                          onClick={() => void handleRemove(member)}
                          className="flex-1 rounded-xl bg-lose px-3 py-1.5 text-sm font-extrabold text-white shadow-[0_2px_0_#9F1239] transition enabled:hover:bg-lose-ink enabled:active:translate-y-0.5 enabled:active:shadow-none disabled:opacity-50"
                        >
                          {busy ? 'Removing…' : 'Remove'}
                        </button>
                        <button
                          type="button"
                          disabled={anyBusy}
                          onClick={() => setConfirmRemoveId(null)}
                          className="flex-1 rounded-xl border-[1.5px] border-line-strong bg-white px-3 py-1.5 text-sm font-extrabold text-ink transition enabled:hover:bg-sand disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2 pl-[46px]">
                      <button
                        type="button"
                        disabled={anyBusy}
                        aria-label={
                          member.role === 'admin'
                            ? `Make ${member.name} a member`
                            : `Make ${member.name} an admin`
                        }
                        onClick={() => void handleRoleChange(member)}
                        className="rounded-xl border-[1.5px] border-line-strong bg-sand px-2.5 py-1.5 text-[11.5px] font-extrabold text-ink transition enabled:hover:bg-white disabled:opacity-50"
                      >
                        {member.role === 'admin' ? 'Make member' : 'Make admin'}
                      </button>
                      <button
                        type="button"
                        disabled={anyBusy}
                        aria-label={`Remove ${member.name}`}
                        onClick={() => setConfirmRemoveId(member.user_id)}
                        className="rounded-xl border-[1.5px] border-lose-border bg-white px-2.5 py-1.5 text-[11.5px] font-extrabold text-lose-ink transition enabled:hover:bg-lose-pale disabled:opacity-50"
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
