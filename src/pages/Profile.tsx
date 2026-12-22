import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { deleteAccount, logout, setLeaderboardOptIn } from '../api/account'
import { startUrl } from '../api/auth'
import { ApiError } from '../api/client'
import type {
  AuthProvider,
  GeneralBoardStatus,
  MatchFormat,
  Sport,
} from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { clearRedirect } from '../auth/redirect'

interface ProfileLocationState {
  notice?: string
}

const PROVIDERS: AuthProvider[] = ['google', 'slack']

const PROVIDER_LABELS: Record<AuthProvider, string> = {
  google: 'Google',
  slack: 'Slack',
}

const SPORT_LABELS: Record<Sport, string> = {
  foosball: 'Foosball',
  table_tennis: 'Table tennis',
}

const FORMAT_LABELS: Record<MatchFormat, string> = {
  singles: 'Singles',
  doubles: 'Doubles',
}

const BOARD_STATUS_NOTES: Record<GeneralBoardStatus, string | null> = {
  eligible: null,
  hidden:
    'A platform owner has hidden your general rating from the general leaderboard.',
  banned:
    'A platform owner has banned this account from the general leaderboard. Your matches no longer count toward general ratings.',
}

const REAUTH_NOTICE =
  'For your security, you were signed out. Sign in again, then return to your profile to delete your account.'

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)

  if (parts.length === 0) {
    return '?'
  }

  const first = parts[0]?.charAt(0) ?? ''
  const last = parts.length > 1 ? (parts.at(-1)?.charAt(0) ?? '') : ''
  return `${first}${last}`.toUpperCase()
}

export function Profile() {
  const { me, refresh, updateMe, clearSession } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const notice = (location.state as ProfileLocationState | null)?.notice

  const [optIn, setOptIn] = useState(me?.leaderboard_opt_in ?? false)
  const [savingOptIn, setSavingOptIn] = useState(false)
  const [optInError, setOptInError] = useState<string | null>(null)

  const [confirmOpen, setConfirmOpen] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const confirmInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (confirmOpen) {
      confirmInputRef.current?.focus()
    }
  }, [confirmOpen])

  if (!me) {
    return <Navigate to="/signin" replace />
  }

  const linkedProviders = new Set(
    me.identities.map((identity) => identity.provider),
  )
  const unlinkedProviders = PROVIDERS.filter(
    (provider) => !linkedProviders.has(provider),
  )
  const placements = me.placement ?? []
  const boardStatusNote = BOARD_STATUS_NOTES[me.general_board_status]
  const currentOptIn = me.leaderboard_opt_in

  async function handleOptInChange(next: boolean) {
    setOptIn(next)
    setSavingOptIn(true)
    setOptInError(null)

    try {
      const updated = await setLeaderboardOptIn(next)
      updateMe(updated)
      setOptIn(updated.leaderboard_opt_in)
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await refresh()
        return
      }

      setOptIn(currentOptIn)
      setOptInError(
        caught instanceof ApiError
          ? caught.message
          : 'Could not update your leaderboard preference. Try again.',
      )
    } finally {
      setSavingOptIn(false)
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
          caught instanceof ApiError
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

  return (
    <main className="mx-auto max-w-md space-y-6 px-4 py-6">
      <div>
        <Link
          to="/groups"
          className="text-sm text-slate-600 underline transition-colors hover:text-slate-900"
        >
          Back to groups
        </Link>
      </div>

      {notice ? (
        <p
          role="status"
          className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700"
        >
          {notice}
        </p>
      ) : null}

      <header className="flex items-center gap-4">
        {me.avatar ? (
          <img
            src={me.avatar}
            alt=""
            className="h-16 w-16 rounded-full object-cover"
          />
        ) : (
          <div
            aria-hidden="true"
            className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-200 text-xl font-semibold text-slate-700"
          >
            {initials(me.name)}
          </div>
        )}
        <div className="min-w-0">
          <h1 className="truncate text-xl font-semibold tracking-tight">
            {me.name}
          </h1>
          <p className="truncate text-sm text-slate-500">
            {me.email ?? 'No email on file'}
          </p>
        </div>
      </header>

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
              You can link another provider using the same verified email.
              You&apos;ll be asked to confirm the merge.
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
        aria-labelledby="general-board-heading"
        className="space-y-4 rounded-lg border border-slate-200 bg-white p-4"
      >
        <div className="space-y-1">
          <h2
            id="general-board-heading"
            className="text-sm font-semibold text-slate-900"
          >
            General leaderboard
          </h2>
          <p className="text-xs text-slate-500">
            Opting in does not rank you by itself. You need 10 valid matches
            against at least 5 different opponents in a sport and format before
            your general rating is shown.
          </p>
        </div>

        <label className="flex items-center justify-between gap-3 text-sm text-slate-900">
          <span>Show me on the general leaderboard</span>
          <input
            type="checkbox"
            role="switch"
            checked={optIn}
            aria-busy={savingOptIn}
            onClick={(event) => {
              if (savingOptIn) {
                event.preventDefault()
              }
            }}
            onChange={(event) => void handleOptInChange(event.target.checked)}
            className="h-5 w-9 shrink-0 accent-slate-900"
          />
        </label>

        {optInError ? (
          <p role="alert" className="text-sm text-red-600">
            {optInError}
          </p>
        ) : null}

        {boardStatusNote ? (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {boardStatusNote}
          </p>
        ) : null}

        <div className="space-y-2 border-t border-slate-100 pt-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Placement progress
          </h3>
          {placements.length === 0 ? (
            <p className="text-sm text-slate-500">No placement data yet.</p>
          ) : (
            <ul className="space-y-2">
              {placements.map((progress) => (
                <li
                  key={`${progress.sport}/${progress.format}`}
                  className="rounded-lg bg-slate-50 px-3 py-2"
                >
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-900">
                      {SPORT_LABELS[progress.sport]} ·{' '}
                      {FORMAT_LABELS[progress.format]}
                    </span>
                    <span className="text-xs text-slate-500">
                      {progress.placed ? 'Placed' : 'Unranked'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {progress.placed
                      ? 'Placement complete.'
                      : `${progress.matches} / ${progress.matches_required} matches · ${progress.opponents} / ${progress.opponents_required} opponents`}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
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
          Deleting anonymizes your account: your name becomes &quot;Deleted
          user&quot;, and your email, avatar, sign-in identities and sessions
          are removed. Your match history is kept so other players&apos; ratings
          and history stay correct. This cannot be undone.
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
    </main>
  )
}
