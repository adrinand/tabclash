import { StrictMode } from 'react'
import { render } from '@testing-library/react'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { vi } from 'vitest'
import type { Me } from '../api/types'
import { AuthProvider } from '../auth/AuthContext'
import { routes } from '../router'

export const me: Me = {
  id: 'user-1',
  name: 'Ana',
  email: 'ana@example.com',
  avatar: null,
  identities: [{ provider: 'google' }],
  timezone: 'Europe/Madrid',
}

export const groups = {
  groups: [
    {
      id: 'group-1',
      name: 'Demo Group',
      description: '',
      role: 'member' as const,
    },
  ],
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export function unauthorized(): Response {
  return json({ error: { code: 'unauthorized', message: 'No session' } }, 401)
}

export const defaultStreak = {
  timezone: 'Europe/Madrid',
  week_start: '2026-12-21',
  current_streak: 3,
  longest_streak: 5,
  current_week_has_match: false,
  at_risk: true,
}

export const emptyRecap = {
  week_start: '2026-12-14',
  week_end: '2026-12-20',
  starts_at: '2026-12-13T23:00:00Z',
  ends_at: '2026-12-20T23:00:00Z',
  timezone: 'Europe/Madrid',
  has_matches: false,
  matches: 0,
  wins: 0,
  losses: 0,
  xp_earned: 0,
  rating_deltas: [],
  achievements: [],
  best_win: null,
  nemesis_changes: [],
}

export const defaultXP = {
  total: 0,
  level: 1,
  level_floor: 0,
  next_level_at: 100,
  progress: 0,
  level_span: 100,
  recent: [],
}

export const defaultProfile = {
  user_id: 'user-1',
  name: 'Ana',
  avatar: null,
  is_owner: true,
  achievements: [],
}

/** Background endpoints the authenticated shell fetches on every page. */
export function appDefaults(url: string): Response | null {
  if (url === '/api/notifications?limit=100') {
    return json({ notifications: [], unread_count: 0 })
  }
  if (url === '/api/me/streak') {
    return json(defaultStreak)
  }
  if (url.startsWith('/api/me/recap')) {
    return json(emptyRecap)
  }
  if (url === '/api/me/xp') {
    return json(defaultXP)
  }
  if (url === '/api/users/user-1/profile') {
    return json(defaultProfile)
  }
  return null
}

export type Handler = (
  url: string,
  init?: RequestInit,
) => Response | Promise<Response>

export function mockFetch(handler: Handler) {
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString()
    return handler(url, init)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

export function renderAt(initialEntry: string) {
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
