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
  leaderboard_opt_in: false,
  general_board_status: 'eligible',
  is_platform_admin: false,
  placement: [
    {
      sport: 'foosball',
      format: 'singles',
      matches: 7,
      opponents: 3,
      matches_required: 10,
      opponents_required: 5,
      placed: false,
    },
    {
      sport: 'foosball',
      format: 'doubles',
      matches: 12,
      opponents: 6,
      matches_required: 10,
      opponents_required: 5,
      placed: true,
    },
    {
      sport: 'table_tennis',
      format: 'singles',
      matches: 0,
      opponents: 0,
      matches_required: 10,
      opponents_required: 5,
      placed: false,
    },
    {
      sport: 'table_tennis',
      format: 'doubles',
      matches: 4,
      opponents: 2,
      matches_required: 10,
      opponents_required: 5,
      placed: false,
    },
  ],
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
