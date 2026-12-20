import { act, cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  groups,
  json,
  me as baseMe,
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

const optInName = 'Show me on the general leaderboard'
const reauthNotice =
  'For your security, you were signed out. Sign in again, then return to your profile to delete your account.'

describe('profile page', () => {
  it('shows account details, linked identities and placement progress', async () => {
    mockFetch((url) => {
      if (url === '/api/me') return json(baseMe)
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/profile')

    expect(
      await screen.findByRole('heading', { name: 'Ana' }),
    ).toBeInTheDocument()
    expect(screen.getByText('ana@example.com')).toBeInTheDocument()
    expect(screen.getByText('Google')).toBeInTheDocument()
    expect(screen.getByText('Linked')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Link Slack' })).toHaveAttribute(
      'href',
      '/api/auth/slack/start',
    )
    expect(screen.getByText('Foosball · Singles')).toBeInTheDocument()
    expect(
      screen.getByText('7 / 10 matches · 3 / 5 opponents'),
    ).toBeInTheDocument()
    expect(screen.getByText('Foosball · Doubles')).toBeInTheDocument()
    expect(screen.getByText('Placement complete.')).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: optInName })).not.toBeChecked()
  })

  it('lists both providers as linked when the merge added the second one', async () => {
    mockFetch((url) => {
      if (url === '/api/me') {
        return json({
          ...baseMe,
          identities: [{ provider: 'google' }, { provider: 'slack' }],
        })
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/profile')

    expect(
      await screen.findByRole('heading', { name: 'Ana' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Google')).toBeInTheDocument()
    expect(screen.getByText('Slack')).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: /Link / }),
    ).not.toBeInTheDocument()
  })

  it('shows a general-board notice when a platform owner hid the rating', async () => {
    mockFetch((url) => {
      if (url === '/api/me') {
        return json({ ...baseMe, general_board_status: 'hidden' })
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/profile')

    expect(
      await screen.findByText(
        'A platform owner has hidden your general rating from the general leaderboard.',
      ),
    ).toBeInTheDocument()
  })

  it('persists the general leaderboard opt-in toggle', async () => {
    const user = userEvent.setup()
    const updated = { ...baseMe, leaderboard_opt_in: true }
    const pendingOptIn: Array<(response: Response) => void> = []
    const fetchMock = mockFetch((url, init) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/groups') return json(groups)
      if (url === '/api/me/leaderboard-optin' && init?.method === 'PUT') {
        return new Promise<Response>((resolve) => {
          pendingOptIn.push(resolve)
        })
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/profile')

    const toggle = await screen.findByRole('switch', { name: optInName })
    expect(toggle).not.toBeChecked()
    expect(toggle).toHaveAttribute('aria-busy', 'false')

    await user.click(toggle)

    expect(toggle).toBeChecked()
    expect(toggle).toBeEnabled()
    expect(toggle).toHaveFocus()
    expect(toggle).toHaveAttribute('aria-busy', 'true')

    const call = fetchMock.mock.calls.find(
      ([url]) => url === '/api/me/leaderboard-optin',
    )
    expect(call?.[1]?.method).toBe('PUT')
    expect(call?.[1]?.credentials).toBe('include')
    expect(call?.[1]?.body).toBe(JSON.stringify({ leaderboard_opt_in: true }))
    const headers = call?.[1]?.headers as Headers
    expect(headers.get('Content-Type')).toBe('application/json')
    expect(headers.get('Accept')).toBe('application/json')

    pendingOptIn[0]?.(json(updated))

    await waitFor(() => expect(toggle).toHaveAttribute('aria-busy', 'false'))
    expect(toggle).toBeChecked()

    // Navigating away and back remounts the page: the toggle must reflect the
    // updated AuthContext rather than the original GET /api/me payload.
    await user.click(screen.getByRole('link', { name: 'Back to groups' }))
    expect(await screen.findByText('Demo Group')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Profile' }))

    expect(await screen.findByRole('switch', { name: optInName })).toBeChecked()
  })

  it('ignores a late opt-in response after the user signed out', async () => {
    const user = userEvent.setup()
    const pendingOptIn: Array<(response: Response) => void> = []
    let signedIn = true
    const fetchMock = mockFetch((url, init) => {
      if (url === '/api/me') return signedIn ? json(baseMe) : unauthorized()
      if (url === '/api/auth/logout' && init?.method === 'POST') {
        signedIn = false
        return new Response(null, { status: 204 })
      }
      if (url === '/api/me/leaderboard-optin' && init?.method === 'PUT') {
        return new Promise<Response>((resolve) => {
          pendingOptIn.push(resolve)
        })
      }
      if (url === '/api/groups') return json(groups)
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/profile')

    const toggle = await screen.findByRole('switch', { name: optInName })
    await user.click(toggle)
    await user.click(screen.getByRole('button', { name: 'Sign out' }))

    expect(
      await screen.findByRole('link', { name: 'Continue with Google' }),
    ).toBeInTheDocument()

    await act(async () => {
      pendingOptIn[0]?.(json({ ...baseMe, leaderboard_opt_in: true }))
    })

    expect(
      screen.getByRole('link', { name: 'Continue with Google' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Your groups' }),
    ).not.toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalledWith('/api/groups', expect.anything())
  })

  it('reverts the opt-in toggle and shows an error when saving fails', async () => {
    const user = userEvent.setup()
    mockFetch((url, init) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/me/leaderboard-optin' && init?.method === 'PUT') {
        return json(
          {
            error: { code: 'internal_error', message: 'Could not save opt-in' },
          },
          500,
        )
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/profile')

    const toggle = await screen.findByRole('switch', { name: optInName })
    await user.click(toggle)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not save opt-in',
    )
    expect(toggle).not.toBeChecked()
  })

  it('requires typing DELETE before deleting the account', async () => {
    const user = userEvent.setup()
    let deleted = false
    const fetchMock = mockFetch((url, init) => {
      if (url === '/api/me' && init?.method === 'DELETE') {
        deleted = true
        return new Response(null, { status: 204 })
      }
      if (url === '/api/me') return deleted ? unauthorized() : json(baseMe)
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/profile')

    expect(
      await screen.findByRole('heading', { name: 'Ana' }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Delete account' }))

    const confirmInput = screen.getByLabelText('Type DELETE to confirm.')
    const deleteButton = screen.getByRole('button', {
      name: 'Delete my account',
    })

    expect(confirmInput).toHaveFocus()
    expect(deleteButton).toBeDisabled()

    await user.type(confirmInput, 'delete')
    expect(deleteButton).toBeDisabled()

    await user.clear(confirmInput)
    await user.type(confirmInput, 'DELETE')
    expect(deleteButton).toBeEnabled()

    await user.click(deleteButton)

    expect(
      await screen.findByText('Your account has been deleted.'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Continue with Google' }),
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/me',
      expect.objectContaining({ method: 'DELETE', credentials: 'include' }),
    )
  })

  it('signs the user out for re-authentication when deletion needs a fresh session', async () => {
    const user = userEvent.setup()
    let signedOut = false
    let deleteAttempts = 0
    const fetchMock = mockFetch((url, init) => {
      if (url === '/api/me' && init?.method === 'DELETE') {
        deleteAttempts += 1
        return json(
          {
            error: {
              code: 'forbidden',
              message: 'Re-authentication required',
            },
          },
          403,
        )
      }
      if (url === '/api/auth/logout' && init?.method === 'POST') {
        signedOut = true
        return new Response(null, { status: 204 })
      }
      if (url === '/api/me') return signedOut ? unauthorized() : json(baseMe)
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/profile')

    await screen.findByRole('heading', { name: 'Ana' })
    await user.click(screen.getByRole('button', { name: 'Delete account' }))
    await user.type(screen.getByLabelText('Type DELETE to confirm.'), 'DELETE')
    await user.click(screen.getByRole('button', { name: 'Delete my account' }))

    expect(await screen.findByText(reauthNotice)).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Continue with Google' }),
    ).toBeInTheDocument()
    expect(deleteAttempts).toBe(1)
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/logout',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    )
  })

  it('still signs out locally when re-auth logout finds the session gone', async () => {
    const user = userEvent.setup()
    mockFetch((url, init) => {
      if (url === '/api/me' && init?.method === 'DELETE') {
        return json(
          {
            error: {
              code: 'forbidden',
              message: 'Re-authentication required',
            },
          },
          403,
        )
      }
      if (url === '/api/auth/logout' && init?.method === 'POST') {
        return json(
          { error: { code: 'unauthorized', message: 'No session' } },
          401,
        )
      }
      if (url === '/api/me') return json(baseMe)
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/profile')

    await screen.findByRole('heading', { name: 'Ana' })
    await user.click(screen.getByRole('button', { name: 'Delete account' }))
    await user.type(screen.getByLabelText('Type DELETE to confirm.'), 'DELETE')
    await user.click(screen.getByRole('button', { name: 'Delete my account' }))

    expect(await screen.findByText(reauthNotice)).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Continue with Google' }),
    ).toBeInTheDocument()
  })

  it('shows an error and stays on the profile when deletion fails', async () => {
    const user = userEvent.setup()
    mockFetch((url, init) => {
      if (url === '/api/me' && init?.method === 'DELETE') {
        return json(
          {
            error: {
              code: 'internal_error',
              message: 'Could not delete the account',
            },
          },
          500,
        )
      }
      if (url === '/api/me') return json(baseMe)
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/profile')

    await screen.findByRole('heading', { name: 'Ana' })
    await user.click(screen.getByRole('button', { name: 'Delete account' }))
    await user.type(screen.getByLabelText('Type DELETE to confirm.'), 'DELETE')
    await user.click(screen.getByRole('button', { name: 'Delete my account' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not delete the account',
    )
    expect(screen.getByRole('heading', { name: 'Ana' })).toBeInTheDocument()
  })

  it('navigates to the profile from the app header', async () => {
    const user = userEvent.setup()
    mockFetch((url) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/groups') return json(groups)
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/')

    await user.click(await screen.findByRole('link', { name: 'Profile' }))

    expect(
      await screen.findByRole('heading', { name: 'Ana' }),
    ).toBeInTheDocument()
  })

  it('sends unauthenticated users from the profile to sign in', async () => {
    const fetchMock = mockFetch((url) => {
      if (url === '/api/me') return unauthorized()
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/profile')

    expect(
      await screen.findByRole('link', { name: 'Continue with Google' }),
    ).toBeInTheDocument()
    expect(fetchMock.mock.calls.every(([url]) => url === '/api/me')).toBe(true)
  })
})
