import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Achievement, Profile, XPProgress } from '../api/types'
import {
  appDefaults,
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

const achievements: Achievement[] = [
  {
    code: 'first_match',
    name: 'First match',
    description: 'Play your first valid match.',
    icon: 'flag',
    criteria_type: 'valid_matches',
    threshold: 1,
    sort_order: 10,
    unlocked: true,
    unlocked_at: '2026-12-20T10:00:00Z',
    progress: 1,
  },
  {
    code: 'regular',
    name: 'Regular',
    description: 'Play ten valid matches.',
    icon: 'calendar',
    criteria_type: 'valid_matches',
    threshold: 10,
    sort_order: 40,
    unlocked: false,
    unlocked_at: null,
    progress: 4,
  },
]

function selfProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    user_id: 'user-1',
    name: 'Ana',
    avatar: null,
    is_owner: true,
    achievements,
    ...overrides,
  }
}

function xpProgress(overrides: Partial<XPProgress> = {}): XPProgress {
  return {
    total: 37,
    level: 1,
    level_floor: 0,
    next_level_at: 100,
    progress: 37,
    level_span: 100,
    recent: [
      {
        amount: 10,
        source_type: 'valid_match',
        source_key: 'match-1',
        match_id: 'match-1',
        created_at: '2026-12-21T10:25:00Z',
      },
    ],
    ...overrides,
  }
}

describe('profile page', () => {
  it('shows account details, timezone, achievements and recent XP for the owner', async () => {
    mockFetch((url) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/users/user-1/profile') return json(selfProfile())
      if (url === '/api/me/xp') return json(xpProgress())
      return (
        appDefaults(url) ??
        (() => {
          throw new Error(`unexpected request: ${url}`)
        })()
      )
    })

    renderAt('/profile')

    expect(
      await screen.findByRole('heading', { name: 'Ana' }),
    ).toBeInTheDocument()
    expect(screen.getByText('ana@example.com')).toBeInTheDocument()
    expect(screen.getByText('Google')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Link Slack' })).toHaveAttribute(
      'href',
      '/api/auth/slack/start',
    )
    expect(screen.getByRole('combobox', { name: 'Timezone' })).toHaveValue(
      'Europe/Madrid',
    )
    expect(await screen.findByText('First match')).toBeInTheDocument()
    expect(screen.getByText('Regular')).toBeInTheDocument()
    expect(screen.getByText('4 / 10')).toBeInTheDocument()
    expect(await screen.findByText('Valid match')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: "Last week's recap" }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/general leaderboard/i)).not.toBeInTheDocument()
  })

  it('shows only unlocked achievements for another player', async () => {
    mockFetch((url) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/users/user-2/profile') {
        return json(
          selfProfile({
            user_id: 'user-2',
            name: 'Ben',
            is_owner: false,
            achievements: [achievements[0]],
          }),
        )
      }
      return (
        appDefaults(url) ??
        (() => {
          throw new Error(`unexpected request: ${url}`)
        })()
      )
    })

    renderAt('/profile/user-2')

    expect(
      await screen.findByRole('heading', { name: 'Ben' }),
    ).toBeInTheDocument()
    expect(screen.getByText('First match')).toBeInTheDocument()
    expect(screen.queryByText('Regular')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Timezone')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Delete account' }),
    ).not.toBeInTheDocument()
  })

  it('saves the timezone through the endpoint', async () => {
    const user = userEvent.setup()
    let savedBody: unknown = null
    const updated = { ...baseMe, timezone: 'UTC' }

    mockFetch((url, init) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/me/timezone' && init?.method === 'PUT') {
        savedBody = JSON.parse(String(init.body))
        return json(updated)
      }
      if (url === '/api/users/user-1/profile') return json(selfProfile())
      if (url === '/api/me/xp') return json(xpProgress())
      return (
        appDefaults(url) ??
        (() => {
          throw new Error(`unexpected request: ${url}`)
        })()
      )
    })

    renderAt('/profile')

    const select = await screen.findByRole('combobox', { name: 'Timezone' })
    await user.selectOptions(select, 'UTC')
    await user.click(screen.getByRole('button', { name: 'Save timezone' }))

    await waitFor(() => expect(savedBody).toEqual({ timezone: 'UTC' }))
    expect(await screen.findByText('Saved')).toBeInTheDocument()
  })

  it('shows an error when the profile is hidden', async () => {
    mockFetch((url) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/users/user-9/profile') {
        return json({ error: { code: 'not_found', message: 'Not found' } }, 404)
      }
      return (
        appDefaults(url) ??
        (() => {
          throw new Error(`unexpected request: ${url}`)
        })()
      )
    })

    renderAt('/profile/user-9')

    expect(
      await screen.findByText(/profile doesn't exist, or you can't view it/i),
    ).toBeInTheDocument()
  })

  it('signs out from the profile page', async () => {
    const user = userEvent.setup()
    let signedOut = false
    let logoutInit: RequestInit | undefined

    mockFetch((url, init) => {
      if (url === '/api/auth/logout' && init?.method === 'POST') {
        signedOut = true
        logoutInit = init
        return new Response(null, { status: 204 })
      }
      if (url === '/api/me') {
        return signedOut ? unauthorized() : json(baseMe)
      }
      if (url === '/api/users/user-1/profile') return json(selfProfile())
      if (url === '/api/me/xp') return json(xpProgress())
      return (
        appDefaults(url) ??
        (() => {
          throw new Error(`unexpected request: ${url}`)
        })()
      )
    })

    renderAt('/profile')

    await user.click(await screen.findByRole('button', { name: 'Sign out' }))

    expect(
      await screen.findByRole('link', { name: 'Continue with Google' }),
    ).toBeInTheDocument()
    expect(logoutInit?.method).toBe('POST')
    expect((logoutInit?.headers as Headers).get('Content-Type')).toBe(
      'application/json',
    )
  })

  it('requires typing DELETE before deleting the account', async () => {
    const user = userEvent.setup()
    let deleted = false

    mockFetch((url, init) => {
      if (url === '/api/me' && init?.method === 'DELETE') {
        deleted = true
        return new Response(null, { status: 204 })
      }
      if (url === '/api/me') return deleted ? unauthorized() : json(baseMe)
      if (url === '/api/users/user-1/profile') return json(selfProfile())
      if (url === '/api/me/xp') return json(xpProgress())
      return (
        appDefaults(url) ??
        (() => {
          throw new Error(`unexpected request: ${url}`)
        })()
      )
    })

    renderAt('/profile')

    await screen.findByRole('heading', { name: 'Ana' })
    await user.click(screen.getByRole('button', { name: 'Delete account' }))

    const confirmInput = screen.getByLabelText('Type DELETE to confirm.')
    const deleteButton = screen.getByRole('button', {
      name: 'Delete my account',
    })
    expect(confirmInput).toHaveFocus()
    expect(deleteButton).toBeDisabled()

    fireEvent.change(confirmInput, { target: { value: 'DELETE' } })
    expect(deleteButton).toBeEnabled()
    await user.click(deleteButton)

    expect(
      await screen.findByText('Your account has been deleted.'),
    ).toBeInTheDocument()
  })

  it('sends unauthenticated users from the profile to sign in', async () => {
    mockFetch((url) => {
      if (url === '/api/me') return unauthorized()
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/profile')

    expect(
      await screen.findByRole('link', { name: 'Continue with Google' }),
    ).toBeInTheDocument()
  })
})
