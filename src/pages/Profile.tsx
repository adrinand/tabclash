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
    return <p className="text-sm text-slate-500">No XP gains yet.</p>
  }
  return (
    <ul className="divide-y divide-slate-100">
      {recent.map((gain, index) => (
        <li
          key={`${gain.source_type}/${gain.source_key}/${gain.created_at}/${index}`}
          className="flex items-center justify-between gap-3 py-2 text-sm"
        >
          <div className="min-w-0">
            <p className="truncate text-slate-900">
              {XP_SOURCE_LABELS[gain.source_type] ?? gain.source_type}
            </p>
            <p className="text-xs text-slate-500">
              <time dateTime={gain.created_at}>
                {new Date(gain.created_at).toLocaleString()}
              </time>
            </p>
          </div>
          <span className="shrink-0 font-semibold tabular-nums text-emerald-700">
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
    if (location.hash === '#achievements' && state.status === 'loaded') {
      document.getElementById('achievements')?.scrollIntoView?.()
    }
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
    <main className="mx-auto max-w-md space-y-6 px-4 py-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          to={isSelf ? '/groups' : '/matches'}
          className="text-sm text-slate-600 underline transition-colors hover:text-slate-900"
        >
          {isSelf ? 'Back to groups' : 'Back to matches'}
        </Link>
        {isSelf ? (
          <button
            type="button"
            disabled={signingOut}
            onClick={() => void handleSignOut()}
            className="text-sm text-slate-600 transition-colors enabled:hover:text-slate-900 disabled:opacity-50"
          >
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        ) : null}
      </div>

      {signOutError ? (
        <p role="alert" className="text-sm text-red-600">
          {signOutError}
        </p>
      ) : null}

      {notice ? (
        <p
          role="status"
          className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700"
        >
          {notice}
        </p>
      ) : null}

      {state.status === 'loading' ? (
        <p role="status" className="text-sm text-slate-500">
          Loading profile…
        </p>
      ) : state.status === 'error' ? (
        <p role="alert" className="text-sm text-red-600">
          {state.message}
        </p>
      ) : profile ? (
        <>
          <header className="flex items-center gap-4">
            {profile.avatar ? (
              <img
                src={profile.avatar}
                alt=""
                className="h-16 w-16 rounded-full object-cover"
              />
            ) : (
              <div
                aria-hidden="true"
                className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-200 text-xl font-semibold text-slate-700"
              >
                {initials(profile.name)}
              </div>
            )}
            <div className="min-w-0">
              <h1 className="truncate text-xl font-semibold tracking-tight">
                {profile.name}
              </h1>
              {isSelf ? (
                <p className="truncate text-sm text-slate-500">
                  {me.email ?? 'No email on file'}
                </p>
              ) : null}
            </div>
          </header>

          {isSelf ? (
            <>
              <section
                aria-labelledby="identities-heading"
                className="space-y-3 rounded-lg border border-slate-200 bg-white p-4"
              >
                <h2
                  id="identities-heading"
                  className="text-sm font-semibold text-slate-900"
                >
                  Linked sign-in providers
                </h2>
                <ul className="space-y-2">
                  {me.identities.map((identity) => (
                    <li
                      key={identity.provider}
                      className="flex items-center justify-between text-sm"
                    >
                      <span>{PROVIDER_LABELS[identity.provider]}</span>
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                        Linked
                      </span>
                    </li>
                  ))}
                </ul>
                {unlinkedProviders.length > 0 ? (
                  <div className="space-y-2 border-t border-slate-100 pt-3">
                    <p className="text-xs text-slate-500">
                      You can link another provider using the same verified
                      email. You&apos;ll be asked to confirm the merge.
                    </p>
                    {unlinkedProviders.map((provider) => (
                      <a
                        key={provider}
                        href={startUrl(provider)}
                        className="block rounded-lg border border-slate-300 px-3 py-2 text-center text-sm font-medium text-slate-900"
                      >
                        Link {PROVIDER_LABELS[provider]}
                      </a>
                    ))}
                  </div>
                ) : null}
              </section>

              <section
                aria-labelledby="timezone-heading"
                className="space-y-3 rounded-lg border border-slate-200 bg-white p-4"
              >
                <div className="space-y-1">
                  <h2
                    id="timezone-heading"
                    className="text-sm font-semibold text-slate-900"
                  >
                    Timezone
                  </h2>
                  <p className="text-xs text-slate-500">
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
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50 disabled:opacity-50"
                  >
                    {savingTimezone ? 'Saving…' : 'Save timezone'}
                  </button>
                  {timezoneSaved ? (
                    <span role="status" className="text-xs text-emerald-700">
                      Saved
                    </span>
                  ) : null}
                </div>
                {timezoneError ? (
                  <p role="alert" className="text-sm text-red-600">
                    {timezoneError}
                  </p>
                ) : null}
              </section>

              <section className="space-y-2 rounded-lg border border-slate-200 bg-white p-4">
                <h2 className="text-sm font-semibold text-slate-900">
                  Last week
                </h2>
                <p className="text-xs text-slate-500">
                  Take another look at last week&apos;s results and awards.
                </p>
                <button
                  type="button"
                  onClick={openRecap}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50"
                >
                  Last week&apos;s recap
                </button>
              </section>
            </>
          ) : null}

          <section
            id="achievements"
            aria-labelledby="achievements-heading"
            className="space-y-3 rounded-lg border border-slate-200 bg-white p-4"
          >
            <h2
              id="achievements-heading"
              className="text-sm font-semibold text-slate-900"
            >
              Achievements
            </h2>
            {profile.achievements.length === 0 ? (
              <p className="text-sm text-slate-500">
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
                aria-labelledby="xp-recent-heading"
                className="space-y-2 rounded-lg border border-slate-200 bg-white p-4"
              >
                <h2
                  id="xp-recent-heading"
                  className="text-sm font-semibold text-slate-900"
                >
                  Recent XP
                </h2>
                {xp ? (
                  <>
                    <p className="text-xs text-slate-500">
                      Level {xp.level} · {xp.total} XP
                    </p>
                    <XPRecentList recent={xp.recent} />
                  </>
                ) : xpError ? (
                  <p role="alert" className="text-sm text-red-600">
                    Could not load recent XP.
                  </p>
                ) : (
                  <p role="status" className="text-sm text-slate-500">
                    Loading XP…
                  </p>
                )}
              </section>

              <section
                aria-labelledby="delete-account-heading"
                className="space-y-3 rounded-lg border border-red-200 bg-white p-4"
              >
                <h2
                  id="delete-account-heading"
                  className="text-sm font-semibold text-red-700"
                >
                  Delete account
                </h2>
                <p className="text-xs text-slate-600">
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
                    className="rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-700 transition-colors enabled:hover:bg-red-50 disabled:opacity-50"
                  >
                    Delete account
                  </button>
                ) : (
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label
                        htmlFor="delete-confirm"
                        className="text-sm text-slate-700"
                      >
                        Type DELETE to confirm.
                      </label>
                      <input
                        id="delete-confirm"
                        ref={confirmInputRef}
                        value={confirmText}
                        onChange={(event) => setConfirmText(event.target.value)}
                        autoComplete="off"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>

                    {deleteError ? (
                      <p role="alert" className="text-sm text-red-600">
                        {deleteError}
                      </p>
                    ) : null}

                    <div className="flex gap-3">
                      <button
                        type="button"
                        disabled={confirmText !== 'DELETE' || deleting}
                        onClick={() => void handleDelete()}
                        className="flex-1 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors enabled:hover:bg-red-700 disabled:opacity-50"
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
                        className="flex-1 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50 disabled:opacity-50"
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
