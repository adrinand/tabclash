import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { ApiError } from '../api/client'
import {
  createInvite,
  deleteGroup,
  disableInvite,
  getGroup,
  listMembers,
  transferOwnership,
  updateGroup,
} from '../api/groups'
import type {
  BestOf,
  GroupDetail,
  GroupMember,
  InvitePolicy,
  MatchCreationPolicy,
  Sport,
  SportSettings,
} from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { GroupSubNav } from '../components/GroupSubNav'
import { SelectMenu } from '../components/SelectMenu'
import { Icon, SlackIcon, SportIcon } from '../components/icons'

const SPORTS: Sport[] = ['foosball', 'table_tennis']

const SPORT_LABELS: Record<Sport, string> = {
  foosball: 'Foosball',
  table_tennis: 'Table tennis',
}

const BEST_OF_OPTIONS: Record<Sport, BestOf[]> = {
  foosball: ['any', 1, 3, 5, 7, 9],
  table_tennis: ['any', 1, 3, 5, 7, 9, 11],
}

const MATCH_CREATION_LABELS: Record<MatchCreationPolicy, string> = {
  members: 'Any member',
  admins: 'Admins and owners only',
}

const INVITE_POLICY_LABELS: Record<InvitePolicy, string> = {
  admins: 'Admins and owners only',
  members: 'All members',
}

type State =
  | { status: 'loading' }
  | { status: 'loaded'; group: GroupDetail; members: GroupMember[] }
  | { status: 'error'; message: string }

function canManage(group: GroupDetail): boolean {
  return group.role === 'owner' || group.role === 'admin'
}

function inviteLink(token: string): string {
  return `${window.location.origin}/join/${token}`
}

export function GroupSettings() {
  const { id = '' } = useParams()
  const { refresh } = useAuth()
  const [state, setState] = useState<State>({ status: 'loading' })

  const reload = useCallback(async () => {
    try {
      const [group, members] = await Promise.all([
        getGroup(id),
        listMembers(id),
      ])
      setState({ status: 'loaded', group, members })
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return
      }

      setState({
        status: 'error',
        message:
          caught instanceof ApiError && caught.status === 404
            ? "This group doesn't exist, or you're not a member."
            : caught instanceof Error
              ? caught.message
              : 'Could not load the group settings.',
      })
    }
  }, [id, refresh])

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
                : 'Could not load the group settings.',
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
          Loading settings…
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
          className="inline-flex items-center gap-1 text-sm font-extrabold text-brand-ink hover:underline"
        >
          <Icon name="arrowLeft" size={14} />
          Back to the group
        </Link>
      </main>
    )
  }

  if (!canManage(state.group)) {
    return <Navigate to={`/groups/${state.group.id}`} replace />
  }

  return (
    <SettingsContent
      key={state.group.id}
      group={state.group}
      members={state.members}
      onReload={reload}
      refresh={refresh}
    />
  )
}

interface SettingsContentProps {
  group: GroupDetail
  members: GroupMember[]
  onReload: () => Promise<void>
  refresh: () => Promise<void>
}

function SettingsContent({
  group,
  members,
  onReload,
  refresh,
}: SettingsContentProps) {
  const navigate = useNavigate()

  const [name, setName] = useState(group.name)
  const [description, setDescription] = useState(group.description)
  const [sports, setSports] = useState<Record<Sport, SportSettings>>(() => ({
    foosball: { ...group.settings.sports.foosball },
    table_tennis: { ...group.settings.sports.table_tennis },
  }))
  const [matchCreation, setMatchCreation] = useState<MatchCreationPolicy>(
    group.settings.match_creation,
  )
  const [invitePolicy, setInvitePolicy] = useState<InvitePolicy>(
    group.settings.invite_policy,
  )
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [inviteBusy, setInviteBusy] = useState(false)
  const [inviteError, setInviteError] = useState<string | null>(null)
  const [inviteConfirm, setInviteConfirm] = useState<
    'regenerate' | 'disable' | null
  >(null)
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>(
    'idle',
  )

  const [transferTarget, setTransferTarget] = useState('')
  const [transferConfirm, setTransferConfirm] = useState('')
  const [transferring, setTransferring] = useState(false)
  const [transferError, setTransferError] = useState<string | null>(null)

  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const isOwner = group.role === 'owner'
  const admins = members.filter((member) => member.role === 'admin')
  const inviteUrl = group.invite ? inviteLink(group.invite.token) : null

  async function runAction<T>(
    action: () => Promise<T>,
    onError: (caught: unknown) => void,
  ): Promise<T | null> {
    try {
      return await action()
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return null
      }

      onError(caught)
      return null
    }
  }

  function errorMessage(caught: unknown, fallback: string): string {
    return caught instanceof ApiError ? caught.message : fallback
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaveError(null)
    setNotice(null)

    const trimmedName = name.trim()

    if (!trimmedName) {
      setSaveError('Enter a group name.')
      return
    }

    if (trimmedName.length > 100) {
      setSaveError('Group name must be 100 characters or fewer.')
      return
    }

    if (description.length > 1000) {
      setSaveError('Description must be 1000 characters or fewer.')
      return
    }

    const anyEnabled = SPORTS.some((sport) => sports[sport].enabled)

    if (!anyEnabled) {
      setSaveError('Keep at least one sport enabled.')
      return
    }

    setSaving(true)

    const saved = await runAction(
      () =>
        updateGroup(group.id, {
          name: trimmedName,
          description,
          settings: {
            sports,
            match_creation: matchCreation,
            invite_policy: invitePolicy,
          },
        }),
      (caught) => {
        setSaveError(
          errorMessage(caught, 'Could not save the group settings. Try again.'),
        )
      },
    )

    if (saved) {
      setName(trimmedName)
      await onReload()
      setNotice('Settings saved.')
    }

    setSaving(false)
  }

  async function handleCopyInvite() {
    if (!inviteUrl) return

    try {
      await navigator.clipboard.writeText(inviteUrl)
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
  }

  async function handleCreateInvite() {
    setInviteBusy(true)
    setInviteError(null)

    const token = await runAction(
      () => createInvite(group.id, false),
      (caught) => {
        setInviteError(
          errorMessage(caught, 'Could not create the invite link. Try again.'),
        )
      },
    )

    if (token !== null) {
      await onReload()
    }

    setInviteBusy(false)
  }

  async function handleRegenerateInvite() {
    setInviteBusy(true)
    setInviteError(null)
    setInviteConfirm(null)

    const token = await runAction(
      () => createInvite(group.id, true),
      (caught) => {
        setInviteError(
          errorMessage(
            caught,
            'Could not regenerate the invite link. Try again.',
          ),
        )
      },
    )

    if (token !== null) {
      await onReload()
      setCopyState('idle')
    }

    setInviteBusy(false)
  }

  async function handleDisableInvite() {
    setInviteBusy(true)
    setInviteError(null)
    setInviteConfirm(null)

    const done = await runAction(
      () => disableInvite(group.id).then(() => true),
      (caught) => {
        setInviteError(
          errorMessage(caught, 'Could not disable the invite link. Try again.'),
        )
      },
    )

    if (done) {
      await onReload()
      setCopyState('idle')
    }

    setInviteBusy(false)
  }

  async function handleTransfer() {
    if (!transferTarget) return

    setTransferring(true)
    setTransferError(null)

    const done = await runAction(
      () => transferOwnership(group.id, transferTarget).then(() => true),
      (caught) => {
        setTransferError(
          errorMessage(caught, 'Could not transfer ownership. Try again.'),
        )
      },
    )

    if (done) {
      await onReload()
      setTransferTarget('')
      setTransferConfirm('')
      setNotice('Ownership transferred. You are now an admin of this group.')
    }

    setTransferring(false)
  }

  async function handleDelete() {
    setDeleting(true)
    setDeleteError(null)

    const done = await runAction(
      () => deleteGroup(group.id).then(() => true),
      (caught) => {
        setDeleteError(
          errorMessage(caught, 'Could not delete the group. Try again.'),
        )
      },
    )

    if (done) {
      navigate('/groups', { replace: true })
      return
    }

    setDeleting(false)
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

      <h1 className="font-display text-[26px] leading-tight font-bold tracking-tight text-ink">
        Group settings
      </h1>

      <GroupSubNav groupID={group.id} role={group.role} />

      {notice ? (
        <p
          role="status"
          className="rounded-xl border border-win-border bg-win-soft px-3 py-2 text-sm font-bold text-win-ink"
        >
          {notice}
        </p>
      ) : null}

      <form
        aria-labelledby="details-heading"
        onSubmit={(event) => void handleSave(event)}
        className="space-y-4 rounded-[22px] border-[1.5px] border-line bg-white p-4 shadow-[0_2px_0_rgba(30,27,75,0.03)]"
      >
        <h2
          id="details-heading"
          className="font-display text-[17px] font-semibold text-ink"
        >
          Details and rules
        </h2>

        <div className="space-y-1">
          <label
            htmlFor="group-name"
            className="text-xs font-extrabold text-ink"
          >
            Group name
          </label>
          <input
            id="group-name"
            value={name}
            maxLength={100}
            onChange={(event) => setName(event.target.value)}
            className="w-full rounded-xl border-[1.5px] border-line-strong bg-[#FFFDF8] px-3 py-2.5 text-sm font-bold text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="group-description"
            className="text-xs font-extrabold text-ink"
          >
            Description (optional)
          </label>
          <textarea
            id="group-description"
            value={description}
            maxLength={1000}
            rows={3}
            onChange={(event) => setDescription(event.target.value)}
            className="w-full rounded-xl border-[1.5px] border-line-strong bg-[#FFFDF8] px-3 py-2.5 text-sm font-bold text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
          />
        </div>

        <fieldset className="space-y-2">
          <legend className="text-xs font-extrabold text-ink">
            Enabled sports
          </legend>
          {SPORTS.map((sport) => {
            const foos = sport === 'foosball'
            return (
              <div
                key={sport}
                className={`space-y-2.5 rounded-2xl border-[1.5px] p-3 ${
                  foos
                    ? 'border-foos-border bg-[#FFFBF5]'
                    : 'border-tt-border bg-[#F5FFFC]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="flex cursor-pointer items-center gap-2 text-[13px] font-extrabold text-ink">
                    <input
                      type="checkbox"
                      checked={sports[sport].enabled}
                      onChange={(event) =>
                        setSports((current) => ({
                          ...current,
                          [sport]: {
                            ...current[sport],
                            enabled: event.target.checked,
                          },
                        }))
                      }
                      className={`h-4 w-4 ${foos ? 'accent-foos-strong' : 'accent-tt'}`}
                    />
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-[8px] ${
                        foos
                          ? 'bg-foos-soft text-foos-strong'
                          : 'bg-tt-soft text-tt-strong'
                      }`}
                    >
                      <SportIcon sport={sport} size={16} />
                    </span>
                    {SPORT_LABELS[sport]}
                  </label>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      foos
                        ? 'bg-foos-soft text-foos-ink'
                        : 'bg-tt-soft text-tt-ink'
                    }`}
                  >
                    Target {foos ? '10' : '11'} pts
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pl-6">
                  <label
                    htmlFor={`best-of-${sport}`}
                    className="text-[11px] font-extrabold text-muted"
                  >
                    Best of
                  </label>
                  <SelectMenu
                    id={`best-of-${sport}`}
                    ariaLabel={`${SPORT_LABELS[sport]} best of`}
                    value={String(sports[sport].best_of)}
                    disabled={!sports[sport].enabled}
                    onChange={(value) => {
                      const bestOf: BestOf =
                        value === 'any' ? 'any' : Number(value)
                      setSports((current) => ({
                        ...current,
                        [sport]: { ...current[sport], best_of: bestOf },
                      }))
                    }}
                    options={BEST_OF_OPTIONS[sport].map((value) => ({
                      value: String(value),
                      label: value === 'any' ? 'Any' : String(value),
                    }))}
                    className="w-32"
                  />
                </div>
              </div>
            )
          })}
        </fieldset>

        <div className="space-y-1">
          <label
            htmlFor="match-creation"
            className="text-xs font-extrabold text-ink"
          >
            Who can create matches
          </label>
          <SelectMenu
            id="match-creation"
            value={matchCreation}
            onChange={(value) => setMatchCreation(value as MatchCreationPolicy)}
            options={(
              Object.keys(MATCH_CREATION_LABELS) as MatchCreationPolicy[]
            ).map((value) => ({
              value,
              label: MATCH_CREATION_LABELS[value],
            }))}
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="invite-policy"
            className="text-xs font-extrabold text-ink"
          >
            Who can see the invite link
          </label>
          <SelectMenu
            id="invite-policy"
            value={invitePolicy}
            onChange={(value) => setInvitePolicy(value as InvitePolicy)}
            options={(Object.keys(INVITE_POLICY_LABELS) as InvitePolicy[]).map(
              (value) => ({
                value,
                label: INVITE_POLICY_LABELS[value],
              }),
            )}
          />
          <p className="text-[11px] font-bold text-muted">
            Only admins and owners can create, regenerate or disable the link.
          </p>
        </div>

        {saveError ? (
          <p
            role="alert"
            className="rounded-xl border border-lose-border bg-lose-pale px-3 py-2 text-sm font-bold text-lose-ink"
          >
            {saveError}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={saving}
          className="h-11 w-full rounded-xl bg-brand px-4 text-sm font-extrabold text-white shadow-[0_3px_0_#3730A3] transition enabled:hover:bg-brand-dark enabled:active:translate-y-0.5 enabled:active:shadow-none disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save settings'}
        </button>
      </form>

      <section
        aria-labelledby="invite-heading"
        className="space-y-3 rounded-[22px] border-2 border-brand-border bg-[#FCFBFF] p-4 shadow-[0_2px_0_rgba(30,27,75,0.03)]"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-brand text-white">
              <Icon name="link" size={17} />
            </span>
            <h2
              id="invite-heading"
              className="font-display text-[17px] font-semibold text-ink"
            >
              Invite link
            </h2>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold ${
              inviteUrl
                ? 'bg-win-soft text-win-ink'
                : 'bg-neutral-soft text-neutral-ink'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${inviteUrl ? 'bg-win' : 'bg-faint'}`}
            />
            {inviteUrl ? 'Active' : 'Off'}
          </span>
        </div>
        <p className="text-xs font-semibold text-muted">
          Anyone signed in who opens this link joins {group.name} as a member.
        </p>

        {inviteError ? (
          <p
            role="alert"
            className="rounded-xl border border-lose-border bg-lose-pale px-3 py-2 text-sm font-bold text-lose-ink"
          >
            {inviteError}
          </p>
        ) : null}

        {inviteUrl ? (
          <>
            <input
              readOnly
              aria-label="Invite link URL"
              value={inviteUrl}
              onFocus={(event) => event.currentTarget.select()}
              className="w-full rounded-xl border-[1.5px] border-line-strong bg-white px-3 py-2.5 text-xs font-bold text-brand-ink"
            />
            {inviteConfirm === null ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyInvite()}
                    className="rounded-xl border-[1.5px] border-line-strong bg-white px-3 py-2 text-sm font-extrabold text-ink transition enabled:hover:bg-sand"
                  >
                    Copy link
                  </button>
                  <button
                    type="button"
                    disabled={inviteBusy}
                    onClick={() => setInviteConfirm('regenerate')}
                    className="rounded-xl border-[1.5px] border-line-strong bg-white px-3 py-2 text-sm font-extrabold text-ink transition enabled:hover:bg-sand disabled:opacity-50"
                  >
                    Regenerate link
                  </button>
                  <button
                    type="button"
                    disabled={inviteBusy}
                    onClick={() => setInviteConfirm('disable')}
                    className="rounded-xl border-[1.5px] border-lose-border bg-white px-3 py-2 text-sm font-extrabold text-lose-ink transition enabled:hover:bg-lose-pale disabled:opacity-50"
                  >
                    Disable link
                  </button>
                </div>
                {copyState === 'copied' ? (
                  <p role="status" className="text-xs font-bold text-win-ink">
                    Copied
                  </p>
                ) : null}
                {copyState === 'failed' ? (
                  <p className="text-xs text-muted">
                    Copy failed — select the link above.
                  </p>
                ) : null}
              </>
            ) : (
              <div className="space-y-2">
                <p className="text-sm font-semibold text-ink">
                  {inviteConfirm === 'regenerate'
                    ? 'Regenerate the invite link? The current link stops working immediately.'
                    : 'Disable the invite link? Anyone with the current link will no longer be able to join.'}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={inviteBusy}
                    onClick={() =>
                      void (inviteConfirm === 'regenerate'
                        ? handleRegenerateInvite()
                        : handleDisableInvite())
                    }
                    className="flex-1 rounded-xl bg-lose px-3 py-2 text-sm font-extrabold text-white shadow-[0_2px_0_#9F1239] transition enabled:hover:bg-lose-ink disabled:opacity-50"
                  >
                    {inviteBusy
                      ? 'Working…'
                      : inviteConfirm === 'regenerate'
                        ? 'Regenerate'
                        : 'Disable'}
                  </button>
                  <button
                    type="button"
                    disabled={inviteBusy}
                    onClick={() => setInviteConfirm(null)}
                    className="flex-1 rounded-xl border-[1.5px] border-line-strong bg-white px-3 py-2 text-sm font-extrabold text-ink transition enabled:hover:bg-sand disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <p className="text-sm font-semibold text-muted">
              There is no active invite link.
            </p>
            <button
              type="button"
              disabled={inviteBusy}
              onClick={() => void handleCreateInvite()}
              className="rounded-xl border-[1.5px] border-line-strong bg-white px-3 py-2 text-sm font-extrabold text-ink transition enabled:hover:bg-sand disabled:opacity-50"
            >
              {inviteBusy ? 'Creating…' : 'Create invite link'}
            </button>
          </>
        )}
      </section>

      <section
        aria-labelledby="slack-heading"
        className="space-y-2.5 rounded-[22px] border-[1.5px] border-line bg-white p-4 shadow-[0_2px_0_rgba(30,27,75,0.03)]"
      >
        <div className="flex items-center justify-between gap-2">
          <h2
            id="slack-heading"
            className="flex items-center gap-2 font-display text-[16px] font-semibold text-ink"
          >
            <SlackIcon size={18} />
            Slack
          </h2>
          <span className="rounded-full bg-gold-soft px-2.5 py-1 text-[10.5px] font-extrabold text-gold-ink">
            Coming soon
          </span>
        </div>
        <p className="text-xs font-semibold text-muted">
          Post match updates to a Slack channel. Workspace connections are
          planned for a later update — your in-app notifications already cover
          confirmations &amp; disputes.
        </p>
      </section>

      {isOwner ? (
        <section
          aria-labelledby="danger-heading"
          className="space-y-5 rounded-[22px] border-[1.5px] border-lose-border bg-[#FFF8F8] p-4"
        >
          <h2
            id="danger-heading"
            className="font-display text-[16px] font-semibold text-lose-ink"
          >
            Ownership and deletion
          </h2>

          <div className="space-y-3">
            <h3 className="text-[13px] font-extrabold text-ink">
              Transfer ownership
            </h3>
            <p className="text-xs text-muted">
              Ownership can only go to an existing admin. You become an admin
              after the transfer.
            </p>

            {admins.length === 0 ? (
              <p className="text-xs text-muted">
                Promote a member to admin on the{' '}
                <Link
                  to={`/groups/${group.id}/members`}
                  className="underline transition-colors hover:text-ink"
                >
                  members page
                </Link>{' '}
                first.
              </p>
            ) : (
              <>
                <div className="space-y-1">
                  <label
                    htmlFor="transfer-target"
                    className="text-xs font-extrabold text-ink"
                  >
                    New owner
                  </label>
                  <SelectMenu
                    id="transfer-target"
                    value={transferTarget}
                    onChange={setTransferTarget}
                    placeholder="Choose an admin"
                    options={admins.map((admin) => ({
                      value: admin.user_id,
                      label: admin.name,
                    }))}
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="transfer-confirm"
                    className="text-xs font-extrabold text-ink"
                  >
                    Type the group name to confirm the transfer.
                  </label>
                  <input
                    id="transfer-confirm"
                    value={transferConfirm}
                    autoComplete="off"
                    onChange={(event) => setTransferConfirm(event.target.value)}
                    className="w-full rounded-xl border-[1.5px] border-line-strong bg-[#FFFDF8] px-3 py-2.5 text-sm font-bold text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                  />
                </div>

                {transferError ? (
                  <p role="alert" className="text-sm text-lose-ink">
                    {transferError}
                  </p>
                ) : null}

                <button
                  type="button"
                  disabled={
                    transferring ||
                    !transferTarget ||
                    transferConfirm !== group.name
                  }
                  onClick={() => void handleTransfer()}
                  className="w-full rounded-xl border-[1.5px] border-lose-border bg-white px-4 py-2 text-sm font-extrabold text-lose-ink transition enabled:hover:bg-lose-pale disabled:opacity-50"
                >
                  {transferring ? 'Transferring…' : 'Transfer ownership'}
                </button>
              </>
            )}
          </div>

          <div className="space-y-3 border-t border-line pt-4">
            <h3 className="text-[13px] font-extrabold text-lose-ink">
              Delete group
            </h3>
            <p className="text-xs text-muted">
              Deleting hides and locks the group and disables its invite link.
              Its match log is kept, and the group is purged after three years
              without valid matches or member sign-ins. This cannot be undone
              from the app.
            </p>

            <div className="space-y-1">
              <label
                htmlFor="delete-confirm"
                className="text-xs font-extrabold text-ink"
              >
                Type the group name to confirm deletion.
              </label>
              <input
                id="delete-confirm"
                value={deleteConfirm}
                autoComplete="off"
                onChange={(event) => setDeleteConfirm(event.target.value)}
                className="w-full rounded-xl border-[1.5px] border-line-strong bg-[#FFFDF8] px-3 py-2.5 text-sm font-bold text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
              />
            </div>

            {deleteError ? (
              <p role="alert" className="text-sm text-lose-ink">
                {deleteError}
              </p>
            ) : null}

            <button
              type="button"
              disabled={deleting || deleteConfirm !== group.name}
              onClick={() => void handleDelete()}
              className="w-full rounded-xl bg-lose px-4 py-2 text-sm font-extrabold text-white shadow-[0_3px_0_#9F1239] transition enabled:hover:bg-lose-ink enabled:active:translate-y-0.5 enabled:active:shadow-none disabled:opacity-50"
            >
              {deleting ? 'Deleting…' : 'Delete group'}
            </button>
          </div>
        </section>
      ) : null}
    </main>
  )
}
