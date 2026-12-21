import { cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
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

describe('authentication flows', () => {
  it('shows only the sign-in screen to unauthenticated users', async () => {
    const fetchMock = mockFetch((url) => {
      if (url === '/api/me') return unauthorized()
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/')

    expect(
      await screen.findByRole('heading', { name: 'Tabclash' }),
    ).toBeInTheDocument()
    expect(
      await screen.findByRole('link', { name: 'Continue with Google' }),
    ).toHaveAttribute('href', '/api/auth/google/start')
    expect(
      screen.getByRole('link', { name: 'Continue with Slack' }),
    ).toHaveAttribute('href', '/api/auth/slack/start')
    expect(screen.queryByText('Your groups')).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.every(([url]) => url === '/api/me')).toBe(true)
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })

  it('lands a signed-in user on their groups', async () => {
    mockFetch((url) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/groups') return json(groups)
      throw new Error(`unexpected request: ${url}`)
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
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument()
  })

  it('shows the home screen with New match even when the user has no groups', async () => {
    mockFetch((url) => {
      if (url === '/api/me') return json(me)
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/')

    expect(
      await screen.findByRole('heading', { name: 'Play' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'New match' })).toHaveAttribute(
      'href',
      '/matches/new',
    )
    expect(screen.getByRole('link', { name: 'Matches' })).toHaveAttribute(
      'href',
      '/matches',
    )
    expect(screen.getByRole('link', { name: 'Groups' })).toHaveAttribute(
      'href',
      '/groups',
    )
  })

  it('finishes sign-in from the callback and lands on the home screen', async () => {
    let signedIn = false
    const fetchMock = mockFetch((url) => {
      if (url === '/api/me') return signedIn ? json(me) : unauthorized()
      if (url.startsWith('/api/auth/google/callback')) {
        signedIn = true
        return json({})
      }
      if (url === '/api/groups') return json(groups)
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/auth/callback/google?code=abc&state=xyz')

    expect(
      await screen.findByRole('link', { name: 'New match' }),
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/google/callback?code=abc&state=xyz',
      expect.objectContaining({ credentials: 'include' }),
    )
    expect(
      fetchMock.mock.calls.filter(
        ([url]) =>
          typeof url === 'string' &&
          url.startsWith('/api/auth/google/callback'),
      ),
    ).toHaveLength(1)
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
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
      if (url === '/api/groups') return json(groups)
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/auth/callback/google?code=abc&state=xyz')

    expect(
      await screen.findByRole('link', { name: 'New match' }),
    ).toBeInTheDocument()

    for (const resolve of pendingInitialChecks) {
      resolve(unauthorized())
    }

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Sign out' }),
      ).toBeInTheDocument()
    })
    expect(screen.getByRole('link', { name: 'New match' })).toBeInTheDocument()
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
      throw new Error(`unexpected request: ${url}`)
    })

    const router = renderAt('/auth/callback/google?code=abc&state=xyz')

    expect(
      await screen.findByRole('heading', { name: 'Merge your accounts?' }),
    ).toBeInTheDocument()
    expect(screen.getByText('ana@example.com')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/auth/merge')
    expect(router.state.location.search).toBe('')

    await user.click(screen.getByRole('button', { name: 'Merge and sign in' }))

    expect(
      await screen.findByText(
        'Accounts merged. Both sign-in providers are now linked.',
      ),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/profile')
    expect(screen.getByRole('heading', { name: 'Ana' })).toBeInTheDocument()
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
    expect(localStorage.length).toBe(0)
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
      throw new Error(`unexpected request: ${url}`)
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
    expect(fetchMock).not.toHaveBeenCalledWith(
      '/api/auth/merge/confirm',
      expect.anything(),
    )
  })

  it('sends a merge screen without a pending token back to sign-in', async () => {
    mockFetch((url) => {
      if (url === '/api/me') return unauthorized()
      throw new Error(`unexpected request: ${url}`)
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
      throw new Error(`unexpected request: ${url}`)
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
      throw new Error(`unexpected request: ${url}`)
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
      throw new Error(`unexpected request: ${url}`)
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
      throw new Error(`unexpected request: ${url}`)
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
      throw new Error(`unexpected request: ${url}`)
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
      throw new Error(`unexpected request: ${url}`)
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
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/onboarding')

    expect(
      await screen.findByRole('heading', { name: 'Your groups' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Demo Group')).toBeInTheDocument()
  })

  it('signs the user out and returns to the sign-in screen', async () => {
    const user = userEvent.setup()
    let signedIn = true
    sessionStorage.setItem('tabclash:redirect', '/join/tok-1')
    mockFetch((url, init) => {
      if (url === '/api/me') return signedIn ? json(me) : unauthorized()
      if (url === '/api/groups') return json(groups)
      if (url === '/api/auth/logout' && init?.method === 'POST') {
        signedIn = false
        return new Response(null, { status: 204 })
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/')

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
      if (url === '/api/groups') return json(groups)
      if (url === '/api/auth/logout' && init?.method === 'POST') {
        return json(
          { error: { code: 'internal', message: 'Could not sign out' } },
          500,
        )
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/')

    await user.click(await screen.findByRole('button', { name: 'Sign out' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not sign out',
    )
    expect(screen.getByRole('link', { name: 'New match' })).toBeInTheDocument()
  })
})
