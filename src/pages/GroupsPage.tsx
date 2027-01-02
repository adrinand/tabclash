import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../api/client'
import { listGroups } from '../api/groups'
import type { GroupRole, GroupSummary } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { Icon } from '../components/icons'

type LoadState =
  | { status: 'loading' }
  | { status: 'loaded'; groups: GroupSummary[] }
  | { status: 'error'; message: string }

const MONOGRAM_TONES = [
  'bg-foos-soft text-foos-ink',
  'bg-tt-soft text-tt-ink',
  'bg-brand-soft text-brand-ink',
  'bg-gold-soft text-gold-ink',
  'bg-violet-soft text-violet-ink',
]

function monogram(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return '?'
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return `${words[0][0]}${words.at(-1)?.[0] ?? ''}`.toUpperCase()
}

function toneFor(id: string): string {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) % 997
  return MONOGRAM_TONES[hash % MONOGRAM_TONES.length] ?? MONOGRAM_TONES[0]
}

const ROLE_STYLES: Record<GroupRole, string> = {
  owner: 'bg-gold-soft text-gold-ink border-gold-border',
  admin: 'bg-brand-soft text-brand-ink border-brand-border',
  member: 'bg-neutral-soft text-neutral-ink border-line',
}

const ROLE_LABELS: Record<GroupRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  member: 'Member',
}

function RoleBadge({ role }: { role: GroupRole }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-extrabold ${ROLE_STYLES[role]}`}
    >
      <Icon
        name={role === 'owner' ? 'star' : role === 'admin' ? 'shield' : 'user'}
        size={10}
      />
      {ROLE_LABELS[role]}
    </span>
  )
}

export function GroupsPage() {
  const { refresh } = useAuth()
  const [state, setState] = useState<LoadState>({ status: 'loading' })

  const applyLoaded = useCallback((groups: GroupSummary[]) => {
    setState({ status: 'loaded', groups })
  }, [])

  const applyFailed = useCallback((caught: unknown) => {
    setState({
      status: 'error',
      message:
        caught instanceof Error
          ? caught.message
          : 'Could not load your groups.',
    })
  }, [])

  const load = useCallback(async () => {
    try {
      applyLoaded(await listGroups())
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return
      }

      applyFailed(caught)
    }
  }, [applyFailed, applyLoaded, refresh])

  useEffect(() => {
    let active = true

    listGroups().then(
      (groups) => {
        if (active) applyLoaded(groups)
      },
      (caught: unknown) => {
        if (!active) return

        if (caught instanceof ApiError && caught.status === 401) {
          void refresh()
          return
        }

        applyFailed(caught)
      },
    )

    return () => {
      active = false
    }
  }, [applyFailed, applyLoaded, refresh])

  function retry() {
    setState({ status: 'loading' })
    void load()
  }

  if (state.status === 'loading') {
    return (
      <main className="mx-auto max-w-md px-4 py-8">
        <p role="status" className="text-sm font-semibold text-muted">
          Loading your groups…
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
        <button
          type="button"
          onClick={() => retry()}
          className="rounded-xl bg-brand px-4 py-2 text-sm font-extrabold text-white shadow-[0_3px_0_#3730A3] transition enabled:hover:bg-brand-dark enabled:active:translate-y-0.5 enabled:active:shadow-none disabled:opacity-50"
        >
          Try again
        </button>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] leading-tight font-bold tracking-tight text-ink">
            Your groups
          </h1>
          <p className="text-sm font-semibold text-muted">
            Pick a crew to see lobbies &amp; bragging rights.
          </p>
        </div>
        <Link
          to="/groups/new"
          className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl bg-brand px-3 text-xs font-extrabold text-white shadow-[0_2px_0_#3730A3] transition hover:bg-brand-dark active:translate-y-0.5 active:shadow-none"
        >
          <Icon name="plus" size={14} />
          Create group
        </Link>
      </div>

      {state.groups.length === 0 ? (
        <section className="space-y-3 rounded-[22px] border-[1.5px] border-line bg-white p-5 text-center shadow-[0_2px_0_rgba(30,27,75,0.03)]">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand-ink">
            <Icon name="users" size={28} />
          </div>
          <p className="text-sm font-semibold text-muted">
            You are not in any groups yet. Create one, or open an invite link a
            teammate shared with you.
          </p>
          <Link
            to="/groups/new"
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-brand px-4 text-sm font-extrabold text-white shadow-[0_3px_0_#3730A3] transition hover:bg-brand-dark active:translate-y-0.5 active:shadow-none"
          >
            <Icon name="plus" size={16} />
            Create your first group
          </Link>
        </section>
      ) : (
        <ul className="space-y-3">
          {state.groups.map((group) => (
            <li key={group.id}>
              <Link
                to={`/groups/${group.id}`}
                className="block rounded-[20px] border-[1.5px] border-line bg-white p-3.5 shadow-[0_2px_0_rgba(30,27,75,0.03)] transition hover:border-line-strong hover:bg-[#FFFDF8]"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-[15px] font-display text-lg font-bold ${toneFor(group.id)}`}
                    >
                      {monogram(group.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-display text-[17px] font-semibold text-ink">
                        {group.name}
                      </p>
                      {group.description ? (
                        <p className="line-clamp-2 text-xs font-semibold text-muted">
                          {group.description}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sand text-muted">
                    <Icon name="chevronRight" size={16} />
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-2 pl-[60px]">
                  <RoleBadge role={group.role} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
