import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router'
import {
  deleteAccount,
  logout,
  setTimezone as saveTimezone,
} from '../api/account'
import { startUrl } from '../api/auth'
import { ApiError } from '../api/client'
import { getProfile, getXP } from '../api/engagement'
import type {
  AuthProvider,
  Profile as ProfileData,
  XPGain,
  XPProgress,
} from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { rememberTimezoneChoice } from '../auth/preferences'
import { clearRedirect } from '../auth/redirect'
import { AchievementBadge } from '../components/Achievements'
import { GoogleIcon, Icon, SlackIcon } from '../components/icons'
import { useWeeklyRecap } from '../notifications/WeeklyRecapContext'

interface ProfileLocationState {
  notice?: string
}

const PROVIDERS: AuthProvider[] = ['google', 'slack']

const PROVIDER_LABELS: Record<AuthProvider, string> = {
  google: 'Google',
  slack: 'Slack',
}

const REAUTH_NOTICE =
  'For your security, you were signed out. Sign in again, then return to your profile to delete your account.'

const XP_SOURCE_LABELS: Record<string, string> = {
  valid_match: 'Valid match',
  match_win: 'Match win',
  explicit_confirmation: 'Confirmed a result',
  achievement_unlocked: 'Achievement unlocked',
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  const first = parts[0]?.charAt(0) ?? ''
  const last = parts.length > 1 ? (parts.at(-1)?.charAt(0) ?? '') : ''
  return `${first}${last}`.toUpperCase()
}

function readSupportedTimezones(): string[] {
  try {
    const intl = Intl as unknown as {
      supportedValuesOf?: (key: string) => string[]
    }
    return intl.supportedValuesOf?.('timeZone') ?? []
  } catch {
    return []
  }
}

function supportedTimezones(current: string): string[] {
  const unique = new Set(readSupportedTimezones())
  unique.add('UTC')
  unique.add(current)
  return Array.from(unique).sort((a, b) => a.localeCompare(b))
}

function XPRecentList({ recent }: { recent: XPGain[] }) {
  if (recent.length === 0) {
    return <p className="text-sm text-muted">No XP gains yet.</p>
  }
  return (
    <ul className="divide-y divide-line">
      {recent.map((gain, index) => (
        <li
          key={`${gain.source_type}/${gain.source_key}/${gain.created_at}/${index}`}
          className="flex items-center justify-between gap-3 py-2.5 text-sm"
        >
          <div className="min-w-0">
            <p className="truncate font-bold text-ink">
              {XP_SOURCE_LABELS[gain.source_type] ?? gain.source_type}
            </p>
            <p className="text-xs text-muted">
              <time dateTime={gain.created_at}>
                {new Date(gain.created_at).toLocaleString()}
              </time>
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-win-soft px-2 py-0.5 font-display text-[13px] font-bold tabular-nums text-win-ink">
            +{gain.amount}
          </span>
        </li>
      ))}
    </ul>
  )
}

type ProfileState =
  | { status: 'loading' }
  | { status: 'loaded'; profile: ProfileData }
  | { status: 'error'; message: string }

export function ProfileRoute() {
  const { userId } = useParams()
  return <Profile key={userId ?? 'self'} userId={userId} />
}

function Profile({ userId }: { userId?: string }) {
  const { me, refresh, updateMe, clearSession } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const notice = (location.state as ProfileLocationState | null)?.notice
  const { openRecap } = useWeeklyRecap()

  const targetId = userId ?? me?.id ?? ''
  const isSelf = me !== null && targetId === me.id

  const [state, setState] = useState<ProfileState>({ status: 'loading' })
  const [xp, setXP] = useState<XPProgress | null>(null)
  const [xpError, setXpError] = useState(false)

  const [timezoneDraft, setTimezoneDraft] = useState<string | null>(null)
  const timezone = timezoneDraft ?? me?.timezone ?? 'UTC'
  const [savingTimezone, setSavingTimezone] = useState(false)
  const [timezoneError, setTimezoneError] = useState<string | null>(null)
  const [timezoneSaved, setTimezoneSaved] = useState(false)

  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState<string | null>(null)

  const [confirmOpen, setConfirmOpen] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const confirmInputRef = useRef<HTMLInputElement>(null)

  const timezones = useMemo(() => supportedTimezones(timezone), [timezone])

  useEffect(() => {
    if (confirmOpen) {
      confirmInputRef.current?.focus()
    }
  }, [confirmOpen])

  useEffect(() => {
    if (!targetId) return
    let active = true

    getProfile(targetId).then(
      (profile) => {
        if (active) setState({ status: 'loaded', profile })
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
              ? "This profile doesn't exist, or you can't view it."
              : caught instanceof Error
                ? caught.message
                : 'Could not load this profile.',
        })
      },
    )

    if (isSelf) {
      getXP().then(
        (progress) => {
          if (active) setXP(progress)
        },
        () => {
          if (active) setXpError(true)
        },
      )
    }

    return () => {
      active = false
    }
  }, [isSelf, refresh, targetId])

  useEffect(() => {
    if (state.status !== 'loaded') return
    const targetId = location.hash.replace(/^#/, '')
    if (!targetId) return
    document.getElementById(targetId)?.scrollIntoView?.()
  }, [location.hash, state.status])

  if (!me) {
    return <Navigate to="/signin" replace />
  }

  const linkedProviders = new Set(
    me.identities.map((identity) => identity.provider),
  )
  const unlinkedProviders = PROVIDERS.filter(
    (provider) => !linkedProviders.has(provider),
  )
  const currentUserID = me.id

  async function handleTimezoneSave() {
    setSavingTimezone(true)
    setTimezoneError(null)
    setTimezoneSaved(false)

    try {
      const updated = await saveTimezone(timezone)
      updateMe(updated)
      setTimezoneDraft(null)
      setTimezoneSaved(true)
      rememberTimezoneChoice(currentUserID)
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return
      }
      setTimezoneError(
        caught instanceof Error
          ? caught.message
          : 'Could not save your timezone. Try again.',
      )
    } finally {
      setSavingTimezone(false)
    }
  }

  async function handleSignOut() {
    setSigningOut(true)
    setSignOutError(null)
    try {
      await logout()
      clearRedirect()
      await refresh()
      navigate('/signin', { replace: true })
    } catch (caught) {
      setSignOutError(
        caught instanceof Error
          ? caught.message
          : 'Could not sign out. Try again.',
      )
    } finally {
      setSigningOut(false)
    }
  }

  async function handleDelete() {
    setDeleting(true)
    setDeleteError(null)

    try {
      await deleteAccount()
      clearSession('Your account has been deleted.')
      clearRedirect()
      navigate('/signin', { replace: true })
    } catch (caught) {
      if (caught instanceof ApiError) {
        if (caught.status === 401) {
          await refresh()
          return
        }
        if (caught.status === 403) {
          await handleReauth()
          return
        }
        setDeleteError(caught.message)
        return
      }
      setDeleteError('Could not delete your account. Try again.')
    } finally {
      setDeleting(false)
    }
  }

  async function handleReauth() {
    try {
      await logout()
    } catch (caught) {
      if (!(caught instanceof ApiError && caught.status === 401)) {
        setDeleteError(
          caught instanceof Error
            ? caught.message
            : 'Could not sign out. Try again.',
        )
        return
      }
    }

    clearSession(REAUTH_NOTICE)
    clearRedirect()
    navigate('/signin', { replace: true })
  }

  const profile = state.status === 'loaded' ? state.profile : null

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          to={isSelf ? '/' : '/matches'}
          className="inline-flex items-center gap-1 text-xs font-extrabold text-brand-ink"
        >
          <Icon name="arrowLeft" size={13} />
          {isSelf ? 'Back to home' : 'Back to matches'}
        </Link>
        {isSelf ? (
          <button
            type="button"
            disabled={signingOut}
            onClick={() => void handleSignOut()}
            className="rounded-xl border-[1.5px] border-line-strong bg-white px-2.5 py-1 text-[11px] font-extrabold text-muted transition enabled:hover:bg-sand enabled:hover:text-ink disabled:opacity-50"
          >
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        ) : null}
      </div>

      {signOutError ? (
        <p
          role="alert"
          className="rounded-xl border border-lose-border bg-lose-pale px-3 py-2 text-sm font-bold text-lose-ink"
        >
          {signOutError}
        </p>
      ) : null}

      {notice ? (
        <p
          role="status"
          className="rounded-xl border border-win-border bg-win-soft px-3 py-2 text-sm font-bold text-win-ink"
        >
          {notice}
        </p>
      ) : null}

      {state.status === 'loading' ? (
        <p role="status" className="text-sm font-semibold text-muted">
          Loading profile…
        </p>
      ) : state.status === 'error' ? (
        <p
          role="alert"
          className="rounded-2xl border border-lose-border bg-lose-pale px-4 py-3 text-sm font-bold text-lose-ink"
        >
          {state.message}
        </p>
      ) : profile ? (
        <>
          <header className="flex items-center gap-4 rounded-[24px] border-[1.5px] border-brand-border bg-gradient-to-br from-brand-soft to-[#FFF8EE] p-4 shadow-[0_2px_0_rgba(30,27,75,0.03)]">
            {profile.avatar ? (
              <img
                src={profile.avatar}
                alt=""
                className="h-[68px] w-[68px] rounded-[20px] border-2 border-white object-cover shadow-sm"
              />
            ) : (
              <div
                aria-hidden="true"
                className="flex h-[68px] w-[68px] items-center justify-center rounded-[20px] bg-brand font-display text-[22px] font-bold text-white shadow-[inset_0_-3px_0_rgba(30,27,75,0.15)]"
              >
                {initials(profile.name)}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h1 className="truncate font-display text-[24px] leading-tight font-bold tracking-tight text-ink">
                {profile.name}
              </h1>
              {isSelf ? (
                <p className="truncate text-xs font-semibold text-muted">
                  {me.email ?? 'No email on file'}
                </p>
              ) : null}
              {isSelf && xp ? (
                <span className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-gold-border bg-white px-2.5 py-0.5 text-[10.5px] font-extrabold text-gold-ink">
                  <Icon name="boltSolid" size={11} />
                  Level {xp.level} · {xp.total} XP
                </span>
              ) : null}
            </div>
          </header>

          {isSelf ? (
            <>
              <section
                aria-labelledby="identities-heading"
                className="space-y-3 rounded-[22px] border-[1.5px] border-line bg-white p-4 shadow-[0_2px_0_rgba(30,27,75,0.03)]"
              >
                <h2
                  id="identities-heading"
                  className="font-display text-[16px] font-semibold text-ink"
                >
                  Linked sign-in providers
                </h2>
                <ul className="space-y-2">
                  {me.identities.map((identity) => (
                    <li
                      key={identity.provider}
                      className="flex items-center justify-between rounded-xl border border-line bg-[#FFFDF8] px-3 py-2 text-sm"
                    >
                      <span className="flex items-center gap-2 font-bold text-ink">
                        {identity.provider === 'google' ? (
                          <GoogleIcon size={17} />
                        ) : (
                          <SlackIcon size={17} />
                        )}
                        {PROVIDER_LABELS[identity.provider]}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-win-soft px-2 py-0.5 text-[10.5px] font-extrabold text-win-ink">
                        <Icon name="check" size={11} />
                        Linked
                      </span>
                    </li>
                  ))}
                </ul>
                {unlinkedProviders.length > 0 ? (
                  <div className="space-y-2 border-t border-line pt-3">
                    <p className="text-xs font-semibold text-muted">
                      You can link another provider using the same verified
                      email. You&apos;ll be asked to confirm the merge.
                    </p>
                    {unlinkedProviders.map((provider) => (
                      <a
                        key={provider}
                        href={startUrl(provider)}
                        className="flex h-10 items-center justify-center gap-2 rounded-xl border-[1.5px] border-line-strong bg-white px-3 text-sm font-extrabold text-ink shadow-[0_2px_0_#EAE2D3] transition hover:bg-sand active:translate-y-0.5 active:shadow-none"
                      >
                        {provider === 'google' ? (
                          <GoogleIcon size={17} />
                        ) : (
                          <SlackIcon size={17} />
                        )}
                        Link {PROVIDER_LABELS[provider]}
                      </a>
                    ))}
                  </div>
                ) : null}
              </section>

              <section
                aria-labelledby="timezone-heading"
                className="space-y-3 rounded-[22px] border-[1.5px] border-line bg-white p-4 shadow-[0_2px_0_rgba(30,27,75,0.03)]"
              >
                <div className="space-y-1">
                  <h2
                    id="timezone-heading"
                    className="font-display text-[16px] font-semibold text-ink"
                  >
                    Timezone
                  </h2>
                  <p className="text-xs font-semibold text-muted">
                    Weekly streaks and recaps use your local Monday–Sunday
                    calendar.
                  </p>
                </div>
                <label htmlFor="profile-timezone" className="sr-only">
                  Timezone
                </label>
                <select
                  id="profile-timezone"
                  value={timezone}
                  disabled={savingTimezone}
                  onChange={(event) => {
                    setTimezoneDraft(event.target.value)
                    setTimezoneSaved(false)
                  }}
                  className="w-full rounded-xl border-[1.5px] border-line-strong bg-[#FFFDF8] px-3 py-2.5 text-sm font-bold text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                >
                  {timezones.map((zone) => (
                    <option key={zone} value={zone}>
                      {zone}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={savingTimezone || timezone === me.timezone}
                    onClick={() => void handleTimezoneSave()}
                    className="rounded-xl border-[1.5px] border-line-strong bg-white px-3 py-1.5 text-sm font-extrabold text-ink shadow-[0_2px_0_#EAE2D3] transition enabled:hover:bg-sand disabled:opacity-50"
                  >
                    {savingTimezone ? 'Saving…' : 'Save timezone'}
                  </button>
                  {timezoneSaved ? (
                    <span
                      role="status"
                      className="text-xs font-extrabold text-win-ink"
                    >
                      Saved
                    </span>
                  ) : null}
                </div>
                {timezoneError ? (
                  <p role="alert" className="text-sm font-bold text-lose-ink">
                    {timezoneError}
                  </p>
                ) : null}
              </section>

              <section className="space-y-2 rounded-[22px] border-[1.5px] border-gold-border bg-[#FFF9EC] p-4">
                <h2 className="flex items-center gap-2 font-display text-[16px] font-semibold text-ink">
                  <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-gold-soft text-gold-ink">
                    <Icon name="calendar" size={16} />
                  </span>
                  Last week
                </h2>
                <p className="text-xs font-semibold text-muted">
                  Take another look at last week&apos;s results and awards.
                </p>
                <button
                  type="button"
                  onClick={openRecap}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border-[1.5px] border-gold-border bg-white px-3 text-sm font-extrabold text-gold-ink shadow-[0_2px_0_rgba(30,27,75,0.06)] transition enabled:hover:bg-gold-soft"
                >
                  Last week&apos;s recap
                  <Icon name="chevronRight" size={14} />
                </button>
              </section>
            </>
          ) : null}

          <section
            id="achievements"
            aria-labelledby="achievements-heading"
            className="scroll-mt-4 space-y-3 rounded-[22px] border-[1.5px] border-line bg-white p-4 shadow-[0_2px_0_rgba(30,27,75,0.03)]"
          >
            <h2
              id="achievements-heading"
              className="font-display text-[16px] font-semibold text-ink"
            >
              Achievements
            </h2>
            {profile.achievements.length === 0 ? (
              <p className="text-sm font-semibold text-muted">
                No unlocked achievements yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {profile.achievements.map((achievement) => (
                  <AchievementBadge
                    key={achievement.code}
                    achievement={achievement}
                  />
                ))}
              </ul>
            )}
          </section>

          {isSelf ? (
            <>
              <section
                id="xp-recent"
                aria-labelledby="xp-recent-heading"
                className="scroll-mt-4 space-y-2 rounded-[22px] border-[1.5px] border-brand-border bg-[#FCFBFF] p-4 shadow-[0_2px_0_rgba(30,27,75,0.03)]"
              >
                <h2
                  id="xp-recent-heading"
                  className="flex items-center gap-2 font-display text-[16px] font-semibold text-ink"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-brand-soft text-brand-ink">
                    <Icon name="bolt" size={16} />
                  </span>
                  Recent XP
                </h2>
                {xp ? (
                  <>
                    <p className="text-xs font-extrabold text-brand-ink">
                      Level {xp.level} · {xp.total} XP
                    </p>
                    <XPRecentList recent={xp.recent} />
                  </>
                ) : xpError ? (
                  <p role="alert" className="text-sm font-bold text-lose-ink">
                    Could not load recent XP.
                  </p>
                ) : (
                  <p role="status" className="text-sm font-semibold text-muted">
                    Loading XP…
                  </p>
                )}
              </section>

              <section
                aria-labelledby="delete-account-heading"
                className="space-y-3 rounded-[22px] border-[1.5px] border-lose-border bg-[#FFF8F8] p-4"
              >
                <h2
                  id="delete-account-heading"
                  className="font-display text-[16px] font-semibold text-lose-ink"
                >
                  Delete account
                </h2>
                <p className="text-xs font-semibold text-muted">
                  Deleting anonymizes your account: your name becomes
                  &quot;Deleted user&quot;, and your email, avatar, sign-in
                  identities and sessions are removed. Your match history is
                  kept so other players&apos; ratings and history stay correct.
                  This cannot be undone.
                </p>

                {!confirmOpen ? (
                  <button
                    type="button"
                    onClick={() => setConfirmOpen(true)}
                    className="rounded-xl border-[1.5px] border-lose-border bg-white px-4 py-2 text-sm font-extrabold text-lose-ink transition enabled:hover:bg-lose-pale disabled:opacity-50"
                  >
                    Delete account
                  </button>
                ) : (
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label
                        htmlFor="delete-confirm"
                        className="text-xs font-extrabold text-ink"
                      >
                        Type DELETE to confirm.
                      </label>
                      <input
                        id="delete-confirm"
                        ref={confirmInputRef}
                        value={confirmText}
                        onChange={(event) => setConfirmText(event.target.value)}
                        autoComplete="off"
                        className="w-full rounded-xl border-[1.5px] border-line-strong bg-white px-3 py-2 text-sm font-bold text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                      />
                    </div>

                    {deleteError ? (
                      <p
                        role="alert"
                        className="text-sm font-bold text-lose-ink"
                      >
                        {deleteError}
                      </p>
                    ) : null}

                    <div className="flex gap-3">
                      <button
                        type="button"
                        disabled={confirmText !== 'DELETE' || deleting}
                        onClick={() => void handleDelete()}
                        className="flex-1 rounded-xl bg-lose px-4 py-2 text-sm font-extrabold text-white shadow-[0_2px_0_#9F1239] transition enabled:hover:bg-lose-ink disabled:opacity-50"
                      >
                        {deleting ? 'Deleting…' : 'Delete my account'}
                      </button>
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={() => {
                          setConfirmOpen(false)
                          setConfirmText('')
                          setDeleteError(null)
                        }}
                        className="flex-1 rounded-xl border-[1.5px] border-line-strong bg-white px-4 py-2 text-sm font-extrabold text-ink transition enabled:hover:bg-sand disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </section>
            </>
          ) : null}
        </>
      ) : null}
    </main>
  )
}
