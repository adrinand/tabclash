import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ApiError } from '../api/client'
import { getGroup, removeMember } from '../api/groups'
import type { GroupDetail, GroupRole } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { GroupMatchesFeed } from '../components/GroupMatchesFeed'
import { GroupSubNav } from '../components/GroupSubNav'
import { Icon, SportIcon } from '../components/icons'

const ROLE_LABELS: Record<GroupRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  member: 'Member',
}

function monogram(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return '?'
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return `${words[0][0]}${words.at(-1)?.[0] ?? ''}`.toUpperCase()
}

const ROLE_CLASSES: Record<GroupRole, string> = {
  owner: 'bg-gold-soft text-gold-ink border-gold-border',
  admin: 'bg-brand-soft text-brand-ink border-brand-border',
  member: 'bg-neutral-soft text-neutral-ink border-line',
}

type State =
  | { status: 'loading' }
  | { status: 'loaded'; group: GroupDetail }
  | { status: 'error'; message: string }

export function GroupPage() {
  const { id = '' } = useParams()
  const { me, refresh } = useAuth()
  const navigate = useNavigate()
  const [state, setState] = useState<State>({ status: 'loading' })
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
        <p role="status" className="text-sm font-bold text-muted">
          Loading the group…
        </p>
      </main>
    )
  }

  if (state.status === 'error') {
    return (
      <main className="mx-auto flex max-w-md flex-col items-start gap-3 px-4 py-8">
        <p role="alert" className="text-sm font-bold text-lose-ink">
          {state.message}
        </p>
        <Link
          to="/groups"
          className="text-sm font-bold text-brand-ink underline transition-colors hover:text-brand-dark"
        >
          Back to your groups
        </Link>
      </main>
    )
  }

  const { group } = state

  async function handleLeave() {
    if (!me) return

    setLeaving(true)
    setLeaveError(null)

    try {
      await removeMember(group.id, me.id)
      navigate('/groups', { replace: true })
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
    <main className="mx-auto max-w-md space-y-5 px-4 py-6">
      <header className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/groups"
            className="inline-flex items-center gap-1 text-xs font-extrabold text-brand-ink"
          >
            <Icon name="arrowLeft" size={13} />
            Back to groups
          </Link>
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-extrabold ${ROLE_CLASSES[group.role]}`}
          >
            <Icon
              name={
                group.role === 'owner'
                  ? 'star'
                  : group.role === 'admin'
                    ? 'shield'
                    : 'user'
              }
              size={10}
            />
            {ROLE_LABELS[group.role]}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[15px] bg-foos-soft font-display text-lg font-bold text-foos-ink">
            {monogram(group.name)}
          </span>
          <div className="min-w-0">
            <h1 className="truncate font-display text-[23px] leading-tight font-bold tracking-tight text-ink">
              {group.name}
            </h1>
            {group.description ? (
              <p className="truncate text-xs font-semibold text-muted">
                {group.description}
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {group.settings.sports.foosball.enabled ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-foos-soft px-2.5 py-1 text-[10.5px] font-extrabold text-foos-ink">
              <SportIcon sport="foosball" size={12} />
              Foosball
            </span>
          ) : null}
          {group.settings.sports.table_tennis.enabled ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-tt-soft px-2.5 py-1 text-[10.5px] font-extrabold text-tt-ink">
              <SportIcon sport="table_tennis" size={12} />
              Table tennis
              {typeof group.settings.sports.table_tennis.best_of === 'number'
                ? ` · BO${group.settings.sports.table_tennis.best_of}`
                : ''}
            </span>
          ) : null}
        </div>
      </header>

      <GroupSubNav groupID={group.id} role={group.role} />

      <GroupMatchesFeed key={group.id} group={group} />

      {group.role === 'owner' ? (
        <p className="text-xs font-bold text-muted">
          You own this group. Transfer ownership from the settings page before
          leaving.
        </p>
      ) : (
        <section
          aria-labelledby="leave-heading"
          className="space-y-3 rounded-2xl border-[1.5px] border-line bg-white p-4 shadow-[0_2px_0_rgba(30,27,75,0.03)]"
        >
          <h2
            id="leave-heading"
            className="font-display text-[15px] font-bold text-ink"
          >
            Leave group
          </h2>
          <p className="text-xs font-bold text-muted">
            Your matches and rating are kept, and rejoining with an invite link
            restores your place on the leaderboard.
          </p>

          {leaveError ? (
            <p role="alert" className="text-sm font-bold text-lose-ink">
              {leaveError}
            </p>
          ) : null}

          {confirmLeave ? (
            <div className="space-y-3">
              <p className="text-sm font-bold text-ink">Leave {group.name}?</p>
              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={leaving}
                  onClick={() => void handleLeave()}
                  className="flex-1 rounded-xl bg-lose px-4 py-2 text-sm font-extrabold text-white shadow-[0_3px_0_#9F1239] transition enabled:hover:bg-lose-ink disabled:opacity-50"
                >
                  {leaving ? 'Leaving…' : 'Leave group'}
                </button>
                <button
                  type="button"
                  disabled={leaving}
                  onClick={() => setConfirmLeave(false)}
                  className="flex-1 rounded-xl border-[1.5px] border-line-strong bg-white px-4 py-2 text-sm font-extrabold text-ink transition enabled:hover:bg-sand disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmLeave(true)}
              className="rounded-xl border-[1.5px] border-lose-border bg-white px-4 py-2 text-sm font-extrabold text-lose-ink transition enabled:hover:bg-lose-soft"
            >
              Leave group
            </button>
          )}
        </section>
      )}
    </main>
  )
}
