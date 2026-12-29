import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AppNotification, GroupDetail, Recap } from '../api/types'
import { AuthProvider } from '../auth/AuthContext'
import { routes } from '../router'
import {
  appDefaults,
  defaultProfile,
  defaultStreak,
  emptyRecap,
  json,
  me,
  mockFetch,
  renderAt,
} from '../test/harness'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  localStorage.clear()
  sessionStorage.clear()
})

function unexpected(url: string): never {
  throw new Error(`unexpected request: ${url}`)
}

const groupSettings: GroupDetail['settings'] = {
  sports: {
    foosball: { enabled: true, best_of: 'any' },
    table_tennis: { enabled: true, best_of: 'any' },
  },
  match_creation: 'members',
  invite_policy: 'admins',
}

function groupDetail(overrides: Partial<GroupDetail> = {}): GroupDetail {
  return {
    id: 'group-1',
    name: 'Demo Group',
    description: '',
    role: 'member',
    settings: groupSettings,
    invite: null,
    ...overrides,
  }
}

const activeRecap: Recap = {
  week_start: '2026-12-14',
  week_end: '2026-12-20',
  starts_at: '2026-12-13T23:00:00Z',
  ends_at: '2026-12-20T23:00:00Z',
  timezone: 'Europe/Madrid',
  has_matches: true,
  matches: 3,
  wins: 2,
  losses: 1,
  xp_earned: 47,
  rating_deltas: [
    {
      group_id: 'group-1',
      group_name: 'Demo Group',
      sport: 'foosball',
      format: 'singles',
      delta: 18,
      matches: 2,
    },
  ],
  achievements: [
    {
      code: 'first_match',
      name: 'First match',
      description: 'Play your first valid match.',
      icon: 'flag',
      unlocked_at: '2026-12-15T10:00:00Z',
    },
  ],
  best_win: {
    match_id: 'match-1',
    group_id: 'group-1',
    group_name: 'Demo Group',
    sport: 'foosball',
    format: 'singles',
    rating_delta: 14,
    final: [10, 7],
    opponents: ['Ben'],
    valid_at: '2026-12-16T10:00:00Z',
  },
  nemesis_changes: [
    {
      group_id: 'group-1',
      group_name: 'Demo Group',
      sport: 'foosball',
      format: 'singles',
      before: { user_id: 'user-2', name: 'Ben', losses: 2, meetings: 4 },
      after: { user_id: 'user-2', name: 'Ben', losses: 3, meetings: 5 },
    },
  ],
}

describe('home snapshot', () => {
  it('shows the weekly streak and XP progress', async () => {
    mockFetch((url) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/me/streak') {
        return json({
          ...defaultStreak,
          current_streak: 3,
          longest_streak: 5,
          current_week_has_match: true,
          at_risk: false,
        })
      }
      if (url === '/api/me/xp') {
        return json({
          total: 137,
          level: 2,
          level_floor: 100,
          next_level_at: 400,
          progress: 37,
          level_span: 300,
          recent: [],
        })
      }
      return appDefaults(url) ?? unexpected(url)
    })

    renderAt('/')

    expect(await screen.findByText('Weekly streak')).toBeInTheDocument()
    expect(screen.getByText('Longest: 5')).toBeInTheDocument()
    expect(
      screen.getByText('You played this week — streak safe.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Level 2')).toBeInTheDocument()
    expect(screen.getByText('137 XP')).toBeInTheDocument()
    expect(screen.getByText('37 / 300 XP to level 3')).toBeInTheDocument()
  })

  it('fetches the streak only once on initial load without StrictMode', async () => {
    localStorage.setItem('tabclash:recap-seen-week:user-1', '2026-12-21')
    const fetchMock = mockFetch((url) => {
      if (url === '/api/me') return json(me)
      return appDefaults(url) ?? unexpected(url)
    })

    // Render without StrictMode to match production mount behavior.
    const router = createMemoryRouter(routes, { initialEntries: ['/'] })
    render(
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>,
    )

    expect(await screen.findByText('Weekly streak')).toBeInTheDocument()
    await waitFor(() => {
      const streakCalls = fetchMock.mock.calls.filter(
        ([url]) => url === '/api/me/streak',
      )
      expect(streakCalls).toHaveLength(1)
    })

    const counts = new Map<string, number>()
    for (const [url] of fetchMock.mock.calls) {
      counts.set(String(url), (counts.get(String(url)) ?? 0) + 1)
    }
    expect(Object.fromEntries(counts)).toEqual({
      '/api/me': 1,
      '/api/me/streak': 1,
      '/api/me/xp': 1,
      '/api/notifications?limit=100': 1,
    })
  })
})

describe('weekly recap sheet', () => {
  it('shows last week’s recap once on the first app open of the new week', async () => {
    const user = userEvent.setup()
    localStorage.clear()
    const fetchMock = mockFetch((url) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/me/streak') return json(defaultStreak)
      if (url === '/api/me/recap?week=2026-12-14') return json(activeRecap)
      return appDefaults(url) ?? unexpected(url)
    })

    renderAt('/')

    expect(
      await screen.findByRole('heading', { name: 'Last week in Tabclash' }),
    ).toBeInTheDocument()
    const closeButton = screen.getByRole('button', { name: 'Close recap' })
    expect(closeButton).toHaveFocus()
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent('3 verified matches')
    expect(dialog).toHaveTextContent('2–1 record')
    expect(dialog).toHaveTextContent('+47')
    expect(within(dialog).getByText('First match')).toBeInTheDocument()
    expect(dialog).toHaveTextContent('10–7 vs Ben')
    expect(dialog).toHaveTextContent(
      'Ben is still your nemesis — 2 → 3 losses in 4 → 5 meetings.',
    )
    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).startsWith('/api/me/recap?week=2026-12-14'),
      ),
    ).toBe(true)

    await user.click(screen.getByRole('button', { name: 'Close recap' }))
    expect(
      screen.queryByRole('heading', { name: 'Last week in Tabclash' }),
    ).not.toBeInTheDocument()
    expect(localStorage.getItem('tabclash:recap-seen-week:user-1')).toBe(
      '2026-12-21',
    )
  })

  it('skips the sheet silently when last week had no activity', async () => {
    localStorage.clear()
    mockFetch((url) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/me/streak') return json(defaultStreak)
      if (url === '/api/me/recap?week=2026-12-14') return json(emptyRecap)
      return appDefaults(url) ?? unexpected(url)
    })

    renderAt('/')

    expect(
      await screen.findByRole('heading', { name: 'Hi, Ana' }),
    ).toBeInTheDocument()
    await waitFor(() => {
      expect(localStorage.getItem('tabclash:recap-seen-week:user-1')).toBe(
        '2026-12-21',
      )
    })
    expect(
      screen.queryByRole('heading', { name: 'Last week in Tabclash' }),
    ).not.toBeInTheDocument()
  })

  it('reopens last week’s recap from the profile', async () => {
    const user = userEvent.setup()
    localStorage.setItem('tabclash:recap-seen-week:user-1', '2026-12-21')
    mockFetch((url) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/users/user-1/profile') return json(defaultProfile)
      if (url === '/api/me/streak') return json(defaultStreak)
      if (url === '/api/me/recap?week=2026-12-14') return json(activeRecap)
      return appDefaults(url) ?? unexpected(url)
    })

    renderAt('/profile')

    await user.click(
      await screen.findByRole('button', { name: "Last week's recap" }),
    )
    expect(
      await screen.findByRole('heading', { name: 'Last week in Tabclash' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toHaveTextContent('3 verified matches')
  })
})

describe('group leaderboard', () => {
  it('shows rivals and nemesis badges only on visible leaderboard rows', async () => {
    const user = userEvent.setup()
    const fetchMock = mockFetch((url) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/groups/group-1') return json(groupDetail())
      if (url.startsWith('/api/groups/group-1/leaderboards')) {
        if (url.includes('format=doubles')) {
          return json({
            group_id: 'group-1',
            sport: 'foosball',
            format: 'doubles',
            entries: [],
          })
        }
        return json({
          group_id: 'group-1',
          sport: 'foosball',
          format: 'singles',
          entries: [
            {
              rank: 1,
              user_id: 'user-2',
              name: 'Alice',
              avatar: null,
              rating: 1042,
              matches_played: 8,
              wins: 5,
              win_rate: 0.625,
              recent_form: 'WWLWL',
            },
            {
              rank: 2,
              user_id: 'user-3',
              name: 'Bob',
              avatar: null,
              rating: 1010,
              matches_played: 6,
              wins: 2,
              win_rate: 0.333,
              recent_form: 'LL',
            },
          ],
        })
      }
      if (url.startsWith('/api/groups/group-1/rivalries')) {
        return json({
          group_id: 'group-1',
          sport: 'foosball',
          format: 'singles',
          rivals: [
            {
              user_id: 'user-2',
              name: 'Alice',
              meetings: 4,
              wins: 3,
              losses: 1,
              last_played: '2026-12-20T10:00:00Z',
            },
            {
              user_id: 'user-9',
              name: 'Unlisted Rival',
              meetings: 2,
              wins: 1,
              losses: 1,
              last_played: '2026-12-19T10:00:00Z',
            },
          ],
          nemesis: {
            user_id: 'user-3',
            name: 'Bob',
            losses: 3,
            meetings: 5,
          },
        })
      }
      return appDefaults(url) ?? unexpected(url)
    })

    renderAt('/groups/group-1/leaderboard')

    expect(await screen.findByText('Alice')).toBeInTheDocument()
    const aliceItem = screen.getByText('Alice').closest('li') as HTMLElement
    const bobItem = screen.getByText('Bob').closest('li') as HTMLElement
    expect(
      within(aliceItem).getByRole('button', { name: 'Rival' }),
    ).toBeInTheDocument()
    expect(
      within(bobItem).getByRole('button', { name: 'Nemesis' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Unlisted Rival')).not.toBeInTheDocument()

    const rivalButton = within(aliceItem).getByRole('button', { name: 'Rival' })
    await user.click(rivalButton)
    expect(screen.getByRole('tooltip')).toHaveTextContent(
      'Rival — you’ve met 4 times, going 3–1.',
    )

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/groups/group-1/leaderboards?sport=foosball&format=singles',
      expect.anything(),
    )

    await user.click(screen.getByRole('button', { name: 'Doubles' }))
    expect(
      await screen.findByText(
        'Nobody has 5 agreed rated matches in Foosball · Doubles yet.',
      ),
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/groups/group-1/leaderboards?sport=foosball&format=doubles',
      expect.anything(),
    )
  })
})

describe('notifications', () => {
  it('shows the inbox, marks notifications read and navigates', async () => {
    const user = userEvent.setup()
    const readRequests: Array<{ url: string; init?: RequestInit }> = []
    let notifications: AppNotification[] = [
      {
        id: 'n1',
        type: 'match_reminder',
        match_id: 'match-1',
        data: { match_id: 'match-1' },
        link: '/matches/match-1',
        created_at: new Date().toISOString(),
        read_at: null,
      },
      {
        id: 'n2',
        type: 'achievement_unlocked',
        match_id: null,
        data: { achievement_code: 'first_match' },
        link: '/profile#achievements',
        created_at: new Date(Date.now() - 60_000).toISOString(),
        read_at: null,
      },
    ]
    let unreadCount = 2

    mockFetch((url, init) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/notifications?limit=100') {
        return json({ notifications, unread_count: unreadCount })
      }
      if (url.endsWith('/read') && init?.method === 'POST') {
        readRequests.push({ url, init })
        const id = url.split('/')[3]
        notifications = notifications.map((item) =>
          item.id === id
            ? { ...item, read_at: new Date().toISOString() }
            : item,
        )
        unreadCount = Math.max(0, unreadCount - 1)
        return new Response(null, { status: 204 })
      }
      return appDefaults(url) ?? unexpected(url)
    })

    const router = renderAt('/notifications')

    expect(await screen.findByText('Match reminder')).toBeInTheDocument()
    expect(screen.getByText('You unlocked First match.')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Notifications/ }),
    ).toHaveTextContent('2')

    const markReadButtons = screen.getAllByRole('button', { name: 'Mark read' })
    expect(markReadButtons).toHaveLength(2)
    await user.click(markReadButtons[0] as HTMLElement)

    expect(readRequests[0]?.url).toBe('/api/notifications/n1/read')
    expect(
      (readRequests[0]?.init?.headers as Headers).get('Content-Type'),
    ).toBe('application/json')
    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: 'Mark read' })).toHaveLength(
        1,
      )
    })
    expect(
      screen.getByRole('link', { name: /Notifications/ }),
    ).toHaveTextContent('1')

    await user.click(
      screen.getByText('Achievement unlocked').closest('button') as HTMLElement,
    )

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/profile')
    })
    expect(readRequests[1]?.url).toBe('/api/notifications/n2/read')
  })

  it('renders unknown notification types without a link', async () => {
    mockFetch((url) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/notifications?limit=100') {
        return json({
          notifications: [
            {
              id: 'n3',
              type: 'future_type',
              match_id: null,
              data: {},
              link: '',
              created_at: new Date().toISOString(),
              read_at: new Date().toISOString(),
            },
          ],
          unread_count: 0,
        })
      }
      return appDefaults(url) ?? unexpected(url)
    })

    const router = renderAt('/notifications')

    expect(await screen.findByText('Notification')).toBeInTheDocument()
    expect(screen.getByText('You have a new notification.')).toBeInTheDocument()
    await userEvent.click(screen.getByText('Notification'))
    expect(router.state.location.pathname).toBe('/notifications')
  })

  it('uses the API unread count and renders match event links', async () => {
    const notifications: AppNotification[] = [
      {
        id: 'submitted',
        type: 'result_submitted',
        match_id: 'match-cross-group',
        data: { match_id: 'match-cross-group' },
        link: '/matches/match-cross-group',
        created_at: new Date().toISOString(),
        read_at: null,
      },
      {
        id: 'confirmed',
        type: 'result_confirmed',
        match_id: 'match-cross-group',
        data: { match_id: 'match-cross-group' },
        link: '/matches/match-cross-group',
        created_at: new Date(Date.now() - 1_000).toISOString(),
        read_at: null,
      },
      {
        id: 'voided',
        type: 'result_voided',
        match_id: 'match-cross-group',
        data: { match_id: 'match-cross-group' },
        link: '/matches/match-cross-group',
        created_at: new Date(Date.now() - 2_000).toISOString(),
        read_at: null,
      },
      {
        id: 'disputed',
        type: 'match_disputed',
        match_id: 'match-cross-group',
        data: { match_id: 'match-cross-group' },
        link: '/matches/match-cross-group',
        created_at: new Date(Date.now() - 3_000).toISOString(),
        read_at: null,
      },
    ]

    mockFetch((url, init) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/notifications?limit=100') {
        return json({ notifications, unread_count: 12 })
      }
      if (url.endsWith('/read') && init?.method === 'POST') {
        return new Response(null, { status: 204 })
      }
      if (url === '/api/matches/match-cross-group') {
        return json({ error: { code: 'not_found', message: 'Not found' } }, 404)
      }
      return appDefaults(url) ?? unexpected(url)
    })

    const router = renderAt('/notifications')

    expect(await screen.findByText('Result submitted')).toBeInTheDocument()
    expect(screen.getByText('Result confirmed')).toBeInTheDocument()
    expect(screen.getByText('Result voided')).toBeInTheDocument()
    expect(screen.getByText('Result disputed')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Notifications/ }),
    ).toHaveTextContent('12')

    await userEvent.click(screen.getByText('Result submitted'))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/matches/match-cross-group')
    })
    expect(
      screen.getByRole('link', { name: /Notifications/ }),
    ).toHaveTextContent('11')
  })
})
