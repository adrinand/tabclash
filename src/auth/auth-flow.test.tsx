import { StrictMode } from 'react'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../router'
import { AuthProvider } from './AuthContext'

const me = {
  id: 'user-1',
  name: 'Ana',
  email: 'ana@example.com',
  avatar: null,
  identities: [{ provider: 'google' as const }],
  leaderboard_opt_in: false,
  general_board_status: 'eligible' as const,
  is_platform_admin: false,
}

const groups = {
  groups: [
    {
      id: 'group-1',
      name: 'Demo Group',
      description: '',
      role: 'member' as const,
    },
  ],
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function unauthorized(): Response {
  return json({ error: { code: 'unauthorized', message: 'No session' } }, 401)
}

type Handler = (url: string, init?: RequestInit) => Response | Promise<Response>

function mockFetch(handler: Handler) {
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString()
    return handler(url, init)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function renderAt(initialEntry: string) {
  const router = createMemoryRouter(routes, { initialEntries: [initialEntry] })
  render(
    <StrictMode>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </StrictMode>,
  )
  return router
}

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

    renderAt('/')

    expect(await screen.findByText('Demo Group')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Your groups' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument()
  })

  it('sends a signed-in user with no groups to onboarding', async () => {
    mockFetch((url) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/groups') return json({ groups: [] })
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/')

    expect(
      await screen.findByRole('heading', { name: 'Welcome, Ana' }),
    ).toBeInTheDocument()
  })

  it('finishes sign-in from the callback and lands on groups', async () => {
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

    expect(await screen.findByText('Demo Group')).toBeInTheDocument()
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

    expect(await screen.findByText('Demo Group')).toBeInTheDocument()

    for (const resolve of pendingInitialChecks) {
      resolve(unauthorized())
    }

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Sign out' }),
      ).toBeInTheDocument()
    })
    expect(screen.getByText('Demo Group')).toBeInTheDocument()
  })

  it('confirms a pending merge and signs the user in', async () => {
    const user = userEvent.setup()
    let signedIn = false
    const fetchMock = mockFetch((url, init) => {
      if (url === '/api/me') return signedIn ? json(me) : unauthorized()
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
      if (url === '/api/groups') return json(groups)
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

    expect(await screen.findByText('Demo Group')).toBeInTheDocument()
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

  it('shows a rate-limit error from the callback', async () => {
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

    expect(await screen.findByText('Demo Group')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Your groups' }),
    ).toBeInTheDocument()
  })

  it('signs the user out and returns to the sign-in screen', async () => {
    const user = userEvent.setup()
    let signedIn = true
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
    expect(screen.getByText('Demo Group')).toBeInTheDocument()
  })
})
