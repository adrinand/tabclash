import { cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  appDefaults,
  groups,
  json,
  me,
  mockFetch,
  renderAt,
  unauthorized,
} from '../test/harness'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
  sessionStorage.clear()
})

function unexpected(url: string): never {
  throw new Error(`unexpected request: ${url}`)
}

describe('authentication flows', () => {
  it('shows the landing page to unauthenticated users', async () => {
    const fetchMock = mockFetch((url) => {
      if (url === '/api/me') return unauthorized()
      unexpected(url)
    })

    renderAt('/')

    expect(
      await screen.findByRole('heading', { name: /Settle the score/ }),
    ).toBeInTheDocument()
    const googleLinks = screen.getAllByRole('link', {
      name: 'Continue with Google',
    })
    expect(googleLinks.length).toBeGreaterThan(0)
    for (const link of googleLinks) {
      expect(link).toHaveAttribute('href', '/api/auth/google/start')
    }
    const slackLinks = screen.getAllByRole('link', {
      name: 'Continue with Slack',
    })
    expect(slackLinks.length).toBeGreaterThan(0)
    for (const link of slackLinks) {
      expect(link).toHaveAttribute('href', '/api/auth/slack/start')
    }
    expect(screen.queryByText('Your groups')).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.every(([url]) => url === '/api/me')).toBe(true)
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })

  it('lands a signed-in user on their groups with the desktop nav', async () => {
    mockFetch((url) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/groups') return json(groups)
      return appDefaults(url) ?? unexpected(url)
    })

    renderAt('/groups')

    expect(await screen.findByText('Demo Group')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Your groups' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Create group' })).toHaveAttribute(
      'href',
      '/groups/new',
    )
    expect(screen.getByRole('link', { name: 'Matches' })).toHaveAttribute(
      'href',
      '/matches',
    )
    expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute(
      'href',
      '/profile',
    )
  })

  it('shows the home snapshot with New match even when the user has no groups', async () => {
    mockFetch((url) => {
      if (url === '/api/me') return json(me)
      return appDefaults(url) ?? unexpected(url)
    })

    renderAt('/')

    expect(
      await screen.findByRole('heading', { name: 'Hi, Ana' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'New match' })).toHaveAttribute(
      'href',
      '/matches/new',
    )
    expect(
      await screen.findByText('At risk — play this week to keep your streak.'),
    ).toBeInTheDocument()
  })

  it('finishes sign-in from the callback and lands on the home screen', async () => {
    let signedIn = false
    const fetchMock = mockFetch((url) => {
      if (url === '/api/me') return signedIn ? json(me) : unauthorized()
      if (url.startsWith('/api/auth/google/callback')) {
        signedIn = true
        return json({})
      }
      return appDefaults(url) ?? unexpected(url)
    })

    renderAt('/auth/callback/google?code=abc&state=xyz')

    expect(
      await screen.findByRole('heading', { name: 'Hi, Ana' }),
    ).toBeInTheDocument()
    expect(
      await screen.findByRole('link', { name: 'New match' }),
    ).toHaveAttribute('href', '/matches/new')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/google/callback?code=abc&state=xyz',
      expect.objectContaining({ credentials: 'include' }),
    )
    expect(localStorage.getItem('tabclash:redirect')).toBeNull()
    expect(sessionStorage.length).toBe(0)
  })

  it('returns to a remembered authenticated match link after sign-in', async () => {
    let signedIn = false
    sessionStorage.setItem('tabclash:redirect', '/matches/match-1')
    mockFetch((url) => {
      if (url === '/api/me') return signedIn ? json(me) : unauthorized()
      if (url.startsWith('/api/auth/google/callback')) {
        signedIn = true
        return json({})
      }
      if (url === '/api/matches/match-1') {
        return json({
          id: 'match-1',
          group_id: 'group-1',
          created_by: 'user-1',
          submitted_by: null,
          sport: 'foosball',
          format: 'singles',
          state: 'expired',
          best_of: 1,
          score: null,
          friendly: false,
          has_open_dispute: false,
          revision: 1,
          created_at: '2026-12-21T10:00:00Z',
          submitted_at: null,
          valid_at: null,
          participants: [],
          open_slots: ['A', 'B'],
          events: [],
          open_dispute: null,
        })
      }
      if (url === '/api/groups/group-1') {
        return json({
          id: 'group-1',
          name: 'Demo Group',
          description: '',
          role: 'member',
          settings: {
            sports: {
              foosball: { enabled: true, best_of: 'any' },
              table_tennis: { enabled: true, best_of: 'any' },
            },
            match_creation: 'members',
            invite_policy: 'admins',
          },
          invite: null,
        })
      }
      return appDefaults(url) ?? unexpected(url)
    })

    renderAt('/auth/callback/google?code=abc&state=xyz')

    expect(
      await screen.findByRole('heading', { name: 'Foosball · Singles' }),
    ).toBeInTheDocument()
  })

  it('ignores a stale initial session check after sign-in succeeds', async () => {
    const pendingInitialChecks: Array<(response: Response) => void> = []
    let signedIn = false

    mockFetch((url) => {
      if (url === '/api/me') {
        if (!signedIn) {
          return new Promise<Response>((resolve) => {
            pendingInitialChecks.push(resolve)
          })
        }
        return json(me)
      }
      if (url.startsWith('/api/auth/google/callback')) {
        signedIn = true
        return json({})
      }
      return appDefaults(url) ?? unexpected(url)
    })

    renderAt('/auth/callback/google?code=abc&state=xyz')

    expect(
      await screen.findByRole('heading', { name: 'Hi, Ana' }),
    ).toBeInTheDocument()

    for (const resolve of pendingInitialChecks) {
      resolve(unauthorized())
    }

    await waitFor(() => {
      expect(
        screen.getByRole('link', { name: 'New match' }),
      ).toBeInTheDocument()
    })
  })

  it('confirms a pending merge and shows the linked identities', async () => {
    const user = userEvent.setup()
    let signedIn = false
    const fetchMock = mockFetch((url, init) => {
      if (url === '/api/me') {
        return signedIn
          ? json({
              ...me,
              identities: [{ provider: 'google' }, { provider: 'slack' }],
            })
          : unauthorized()
      }
      if (url.startsWith('/api/auth/google/callback')) {
        return json(
          { merge_token: 'merge-token-1', email: 'ana@example.com' },
          202,
        )
      }
      if (url === '/api/auth/merge/confirm' && init?.method === 'POST') {
        signedIn = true
        return json({})
      }
      return appDefaults(url) ?? unexpected(url)
    })

    const router = renderAt('/auth/callback/google?code=abc&state=xyz')

    expect(
      await screen.findByRole('heading', { name: 'Merge your accounts?' }),
    ).toBeInTheDocument()
    expect(screen.getByText('ana@example.com')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/auth/merge')

    await user.click(screen.getByRole('button', { name: 'Merge and sign in' }))

    expect(
      await screen.findByText(
        'Accounts merged. Both sign-in providers are now linked.',
      ),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/profile')
    expect(
      await screen.findByRole('heading', { name: 'Ana' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Google')).toBeInTheDocument()
    expect(screen.getByText('Slack')).toBeInTheDocument()
    expect(screen.queryByText('Link Slack')).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/merge/confirm',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({ merge_token: 'merge-token-1' }),
      }),
    )
    expect(localStorage.getItem('tabclash:redirect')).toBeNull()
    expect(sessionStorage.length).toBe(0)
  })

  it('declining a merge cancels sign-in and returns to the sign-in screen', async () => {
    const user = userEvent.setup()
    const fetchMock = mockFetch((url, init) => {
      if (url === '/api/me') return unauthorized()
      if (url.startsWith('/api/auth/google/callback')) {
        return json(
          { merge_token: 'merge-token-1', email: 'ana@example.com' },
          202,
        )
      }
      if (url === '/api/auth/merge/decline' && init?.method === 'POST') {
        return new Response(null, { status: 204 })
      }
      unexpected(url)
    })

    renderAt('/auth/callback/google?code=abc&state=xyz')

    expect(
      await screen.findByRole('heading', { name: 'Merge your accounts?' }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel sign-in' }))

    expect(await screen.findByText(/Sign-in cancelled/)).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Continue with Google' }),
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/merge/decline',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ merge_token: 'merge-token-1' }),
      }),
    )
  })

  it('sends a merge screen without a pending token back to sign-in', async () => {
    mockFetch((url) => {
      if (url === '/api/me') return unauthorized()
      unexpected(url)
    })

    renderAt('/auth/merge')

    expect(
      await screen.findByRole('link', { name: 'Continue with Google' }),
    ).toBeInTheDocument()
  })

  it('shows an error when the callback returns a malformed pending merge', async () => {
    mockFetch((url) => {
      if (url === '/api/me') return unauthorized()
      if (url.startsWith('/api/auth/google/callback')) {
        return json({ email: 'ana@example.com' }, 202)
      }
      unexpected(url)
    })

    renderAt('/auth/callback/google?code=abc&state=xyz')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not start account merge',
    )
    expect(
      screen.getByRole('link', { name: 'Back to sign in' }),
    ).toBeInTheDocument()
  })

  it('explains a provider-cancelled callback', async () => {
    const fetchMock = mockFetch((url) => {
      if (url === '/api/me') return unauthorized()
      unexpected(url)
    })

    renderAt('/auth/callback/google?error=access_denied')

    expect(
      await screen.findByText(
        'Sign-in was cancelled before it finished. Try again.',
      ),
    ).toBeInTheDocument()
    expect(fetchMock.mock.calls.every(([url]) => url === '/api/me')).toBe(true)
  })

  it('clears a stale invite link when starting a normal sign-in', async () => {
    sessionStorage.setItem('tabclash:redirect', '/join/tok-1')
    mockFetch((url) => {
      if (url === '/api/me') return unauthorized()
      unexpected(url)
    })

    renderAt('/signin')

    expect(
      await screen.findByRole('heading', { name: 'Tabclash' }),
    ).toBeInTheDocument()
    expect(sessionStorage.length).toBe(0)
  })

  it('clears a remembered invite link when sign-in is cancelled', async () => {
    sessionStorage.setItem('tabclash:redirect', '/join/tok-1')
    mockFetch((url) => {
      if (url === '/api/me') return unauthorized()
      unexpected(url)
    })

    renderAt('/auth/callback/google?error=access_denied')

    expect(
      await screen.findByText(
        'Sign-in was cancelled before it finished. Try again.',
      ),
    ).toBeInTheDocument()
    expect(sessionStorage.length).toBe(0)
  })

  it('preserves a remembered invite link after a rate-limit callback error', async () => {
    const user = userEvent.setup()
    sessionStorage.setItem('tabclash:redirect', '/join/tok-1')
    mockFetch((url) => {
      if (url === '/api/me') return unauthorized()
      if (url.startsWith('/api/auth/google/callback')) {
        return json(
          { error: { code: 'rate_limited', message: 'Too many requests' } },
          429,
        )
      }
      unexpected(url)
    })

    renderAt('/auth/callback/google?code=abc&state=xyz')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Too many sign-in attempts. Wait a moment and try again.',
    )
    expect(sessionStorage.getItem('tabclash:redirect')).toBe('/join/tok-1')

    await user.click(screen.getByRole('link', { name: 'Back to sign in' }))
    expect(
      await screen.findByRole('heading', { name: 'Tabclash' }),
    ).toBeInTheDocument()
    expect(sessionStorage.getItem('tabclash:redirect')).toBe('/join/tok-1')
  })

  it('guards the onboarding route for unauthenticated users', async () => {
    const fetchMock = mockFetch((url) => {
      if (url === '/api/me') return unauthorized()
      unexpected(url)
    })

    renderAt('/onboarding')

    expect(
      await screen.findByRole('link', { name: 'Continue with Google' }),
    ).toBeInTheDocument()
    expect(fetchMock.mock.calls.every(([url]) => url === '/api/me')).toBe(true)
  })

  it('redirects a user who already has groups off onboarding', async () => {
    mockFetch((url) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/groups') return json(groups)
      return appDefaults(url) ?? unexpected(url)
    })

    renderAt('/onboarding')

    expect(
      await screen.findByRole('heading', { name: 'Your groups' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Demo Group')).toBeInTheDocument()
  })

  it('signs the user out from the profile page and clears remembered paths', async () => {
    const user = userEvent.setup()
    let signedIn = true
    sessionStorage.setItem('tabclash:redirect', '/join/tok-1')
    mockFetch((url, init) => {
      if (url === '/api/me') return signedIn ? json(me) : unauthorized()
      if (url === '/api/auth/logout' && init?.method === 'POST') {
        signedIn = false
        return new Response(null, { status: 204 })
      }
      return appDefaults(url) ?? unexpected(url)
    })

    renderAt('/profile')

    await user.click(await screen.findByRole('button', { name: 'Sign out' }))

    expect(
      await screen.findByRole('link', { name: 'Continue with Google' }),
    ).toBeInTheDocument()
    expect(sessionStorage.length).toBe(0)
  })

  it('keeps the user signed in and shows an error when sign-out fails', async () => {
    const user = userEvent.setup()
    mockFetch((url, init) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/auth/logout' && init?.method === 'POST') {
        return json(
          { error: { code: 'internal', message: 'Could not sign out' } },
          500,
        )
      }
      return appDefaults(url) ?? unexpected(url)
    })

    renderAt('/profile')

    await user.click(await screen.findByRole('button', { name: 'Sign out' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not sign out',
    )
    expect(screen.getByRole('heading', { name: 'Ana' })).toBeInTheDocument()
  })
})
