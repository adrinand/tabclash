import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type {
  GroupDetail,
  GroupMember,
  MatchDetail,
  MatchPreview,
} from '../api/types'
import {
  json,
  me as baseMe,
  mockFetch,
  renderAt,
  unauthorized,
} from '../test/harness'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  sessionStorage.clear()
  FakeEventSource.instances = []
})

class FakeEventSource {
  static instances: FakeEventSource[] = []

  readonly url: string
  readonly withCredentials: boolean
  onopen: ((event: Event) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  readyState = 1
  closed = false
  private listeners = new Map<string, EventListenerOrEventListenerObject[]>()

  constructor(url: string, init?: EventSourceInit) {
    this.url = url
    this.withCredentials = init?.withCredentials ?? false
    FakeEventSource.instances.push(this)
  }

  addEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject | null,
  ) {
    if (!listener) {
      return
    }
    const current = this.listeners.get(type) ?? []
    current.push(listener)
    this.listeners.set(type, current)
  }

  close() {
    this.closed = true
    this.readyState = 2
  }

  emitError(terminal = true) {
    this.readyState = terminal ? 2 : 0
    this.onerror?.(new Event('error'))
  }

  emitOpen() {
    this.onopen?.(new Event('open'))
  }

  emitMatchUpdated(data: string) {
    const event = new MessageEvent('match_updated', { data })
    for (const listener of this.listeners.get('match_updated') ?? []) {
      if (typeof listener === 'function') {
        listener(event)
      } else {
        listener.handleEvent(event)
      }
    }
  }
}

function activeStream(): FakeEventSource {
  const active = FakeEventSource.instances.filter((source) => !source.closed)
  expect(active).toHaveLength(1)
  return active[0] as FakeEventSource
}

const defaultSettings: GroupDetail['settings'] = {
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
    description: 'Friday nights',
    role: 'member',
    settings: defaultSettings,
    invite: null,
    ...overrides,
  }
}

function members(): GroupMember[] {
  return [
    {
      user_id: 'user-1',
      name: 'Ana',
      avatar: null,
      role: 'member',
      joined_at: '2026-12-20T10:00:00Z',
    },
    {
      user_id: 'user-2',
      name: 'Ben',
      avatar: null,
      role: 'member',
      joined_at: '2026-12-20T10:01:00Z',
    },
  ]
}

function matchDetail(overrides: Partial<MatchDetail> = {}): MatchDetail {
  return {
    id: 'match-1',
    group_id: null,
    created_by: 'user-1',
    sport: 'foosball',
    format: 'singles',
    state: 'open',
    best_of: 1,
    score: null,
    general_excluded: false,
    created_at: '2026-12-21T10:00:00Z',
    submitted_at: null,
    valid_at: null,
    participants: [
      {
        user_id: 'user-1',
        name: 'Ana',
        avatar: null,
        side: 'A',
        accepted_at: '2026-12-21T10:00:00Z',
      },
    ],
    open_slots: ['B'],
    share: {
      token: 'share-t1',
      url: 'https://tabclash.party/m/share-t1',
    },
    events: [
      {
        id: 'event-1',
        type: 'created',
        actor_id: 'user-1',
        data: {},
        created_at: '2026-12-21T10:00:00Z',
      },
    ],
    ...overrides,
  }
}

function fullMatch(overrides: Partial<MatchDetail> = {}): MatchDetail {
  return matchDetail({
    participants: [
      {
        user_id: 'user-1',
        name: 'Ana',
        avatar: null,
        side: 'A',
        accepted_at: '2026-12-21T10:00:00Z',
      },
      {
        user_id: 'user-2',
        name: 'Ben',
        avatar: null,
        side: 'B',
        accepted_at: '2026-12-21T10:05:00Z',
      },
    ],
    open_slots: [],
    ...overrides,
  })
}

function preview(overrides: Partial<MatchPreview> = {}): MatchPreview {
  return {
    sport: 'foosball',
    format: 'singles',
    best_of: 1,
    state: 'open',
    group: null,
    participants: [
      {
        user_id: 'user-1',
        name: 'Ana',
        avatar: null,
        side: 'A',
      },
    ],
    open_slots: ['B'],
    ...overrides,
  }
}

function jsonBody(init?: RequestInit): unknown {
  return JSON.parse(String(init?.body ?? 'null'))
}

function clickTimes(label: string, count: number) {
  const button = screen.getByRole('button', { name: label })
  for (let index = 0; index < count; index += 1) {
    fireEvent.click(button)
  }
}

describe('match creation', () => {
  it('creates a general match with defaults and opens the match with a share link', async () => {
    const user = userEvent.setup()
    let posted: unknown = null
    const created = matchDetail()

    mockFetch((url, init) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/groups') return json({ groups: [] })
      if (url === '/api/matches' && init?.method === 'POST') {
        posted = jsonBody(init)
        return json(created, 201)
      }
      if (url === '/api/matches/match-1') return json(created)
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/matches/new')

    expect(
      await screen.findByRole('heading', { name: 'New match' }),
    ).toBeInTheDocument()

    const createButton = screen.getByRole('button', { name: 'Create match' })
    await waitFor(() => expect(createButton).toBeEnabled())
    await user.click(createButton)

    expect(
      await screen.findByRole('heading', { name: 'Foosball · Singles' }),
    ).toBeInTheDocument()
    expect(posted).toEqual({
      sport: 'foosball',
      format: 'singles',
      best_of: 1,
    })
    expect(screen.getByLabelText('Match share link URL')).toHaveValue(
      created.share.url,
    )
    expect(
      screen.getByRole('img', { name: 'QR code for the match share link' }),
    ).toBeInTheDocument()
  })

  it('preselects a group and enforces its fixed best-of and disabled sports', async () => {
    const user = userEvent.setup()
    let posted: unknown = null
    const group = groupDetail({
      settings: {
        ...defaultSettings,
        sports: {
          foosball: { enabled: true, best_of: 5 },
          table_tennis: { enabled: false, best_of: 'any' },
        },
      },
    })
    const created = matchDetail({ group_id: 'group-1', best_of: 5 })

    mockFetch((url, init) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/groups') {
        return json({
          groups: [
            {
              id: 'group-1',
              name: 'Demo Group',
              description: '',
              role: 'member',
            },
          ],
        })
      }
      if (url === '/api/groups/group-1') return json(group)
      if (url === '/api/groups/group-1/matches' && init?.method === 'POST') {
        posted = jsonBody(init)
        return json(created, 201)
      }
      if (url === '/api/matches/match-1') return json(created)
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/matches/new?group=group-1')

    expect(
      await screen.findByText('Best of 5 (fixed by the group)'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Table tennis' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Foosball' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await user.click(screen.getByRole('button', { name: 'Doubles' }))
    await user.click(screen.getByRole('button', { name: 'Create match' }))

    expect(
      await screen.findByText('Best of 5 · Group match'),
    ).toBeInTheDocument()
    expect(posted).toEqual({
      sport: 'foosball',
      format: 'doubles',
      best_of: 5,
    })
  })

  it('lets the creator choose best-of when the group leaves the sport open', async () => {
    const user = userEvent.setup()
    let posted: unknown = null
    const group = groupDetail()
    const created = matchDetail({ group_id: 'group-1', best_of: 3 })

    mockFetch((url, init) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/groups') {
        return json({
          groups: [
            {
              id: 'group-1',
              name: 'Demo Group',
              description: '',
              role: 'member',
            },
          ],
        })
      }
      if (url === '/api/groups/group-1') return json(group)
      if (url === '/api/groups/group-1/matches' && init?.method === 'POST') {
        posted = jsonBody(init)
        return json(created, 201)
      }
      if (url === '/api/matches/match-1') return json(created)
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/matches/new?group=group-1')
    await screen.findByRole('heading', { name: 'New match' })
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Create match' }),
      ).toBeEnabled(),
    )

    await user.click(screen.getByLabelText('Best of'))
    await user.click(screen.getByRole('option', { name: '3' }))
    await user.click(screen.getByRole('button', { name: 'Create match' }))

    await screen.findByRole('heading', { name: 'Foosball · Singles' })
    expect(posted).toEqual({
      sport: 'foosball',
      format: 'singles',
      best_of: 3,
    })
  })

  it('blocks group creation when only admins may create matches', async () => {
    const group = groupDetail({
      role: 'member',
      settings: { ...defaultSettings, match_creation: 'admins' },
    })

    mockFetch((url) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/groups') {
        return json({
          groups: [
            {
              id: 'group-1',
              name: 'Demo Group',
              description: '',
              role: 'member',
            },
          ],
        })
      }
      if (url === '/api/groups/group-1') return json(group)
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/matches/new?group=group-1')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Only this group's admins and owner can create matches.",
    )
    expect(screen.getByRole('button', { name: 'Create match' })).toBeDisabled()
  })
})

describe('match lists', () => {
  it('lists personal matches grouped by state with cursor pagination', async () => {
    const user = userEvent.setup()
    const open = matchDetail({
      id: 'match-open',
      state: 'open',
      open_slots: ['B'],
    })
    const valid = matchDetail({
      id: 'match-valid',
      group_id: 'group-1',
      format: 'doubles',
      state: 'valid',
      open_slots: [],
      participants: [...fullMatch().participants],
      score: { final: [10, 7] },
    })
    const pending = matchDetail({
      id: 'match-pending',
      sport: 'table_tennis',
      state: 'pending',
      open_slots: [],
    })
    let cursorCalls = 0

    mockFetch((url) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/me/matches') {
        return json({ matches: [open, valid], next_cursor: 'cursor-1' })
      }
      if (url === '/api/me/matches?cursor=cursor-1') {
        cursorCalls += 1
        return json({ matches: [pending], next_cursor: null })
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/matches')

    expect(
      await screen.findByRole('heading', { name: 'Your matches' }),
    ).toBeInTheDocument()
    expect(
      await screen.findByRole('link', { name: /Foosball · Singles/ }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Open' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Valid' })).toBeInTheDocument()
    expect(screen.getByText('Team B open')).toBeInTheDocument()
    expect(screen.getAllByText('Group match').length).toBeGreaterThan(0)
    expect(screen.getAllByText('General match').length).toBeGreaterThan(0)

    await user.click(screen.getByRole('button', { name: 'Load more' }))

    expect(
      await screen.findByRole('heading', { name: 'Pending' }),
    ).toBeInTheDocument()
    expect(cursorCalls).toBe(1)
    expect(
      screen.getByRole('link', { name: /Foosball · Singles/ }),
    ).toHaveAttribute('href', '/matches/match-open')
  })

  it('shows a group match feed with filters and a New match action for members', async () => {
    const user = userEvent.setup()
    const group = groupDetail()
    const openMatch = matchDetail({ id: 'match-open' })
    const requested: string[] = []

    mockFetch((url) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/groups/group-1') return json(group)
      if (url === '/api/groups/group-1/members') {
        return json({ members: members() })
      }
      if (url.startsWith('/api/groups/group-1/matches')) {
        requested.push(url)
        if (url.includes('state=pending')) {
          return json({ matches: [], next_cursor: null })
        }
        return json({ matches: [openMatch], next_cursor: null })
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/groups/group-1')

    expect(
      await screen.findByRole('link', { name: 'New match' }),
    ).toHaveAttribute('href', '/matches/new?group=group-1')
    expect(
      await screen.findByRole('link', { name: /Foosball · Singles/ }),
    ).toHaveAttribute('href', '/matches/match-open')

    await user.click(screen.getByRole('combobox', { name: 'Filter by state' }))
    await user.click(screen.getByRole('option', { name: 'Pending' }))

    expect(
      await screen.findByText('No matches in this group yet.'),
    ).toBeInTheDocument()
    expect(requested.some((url) => url.includes('state=pending'))).toBe(true)
  })

  it('hides the group New match action when only admins may create', async () => {
    const group = groupDetail({
      settings: { ...defaultSettings, match_creation: 'admins' },
    })

    mockFetch((url) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/groups/group-1') return json(group)
      if (url === '/api/groups/group-1/members') {
        return json({ members: members() })
      }
      if (url.startsWith('/api/groups/group-1/matches')) {
        return json({ matches: [], next_cursor: null })
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/groups/group-1')

    expect(
      await screen.findByText('Only admins and the owner can create matches.'),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'New match' }),
    ).not.toBeInTheDocument()
  })
})

describe('match detail', () => {
  it('shows participants, share copy/rotate/QR and event timeline', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })
    const detail = matchDetail({
      events: [
        {
          id: 'event-1',
          type: 'created',
          actor_id: 'user-1',
          data: {},
          created_at: '2026-12-21T10:00:00Z',
        },
        {
          id: 'event-2',
          type: 'joined',
          actor_id: 'user-2',
          data: { side: 'B' },
          created_at: '2026-12-21T10:05:00Z',
        },
      ],
    })
    const rotated = {
      token: 'share-t2',
      url: 'https://tabclash.party/m/share-t2',
      open_slots: ['B'],
    }
    let regenerateBody: unknown = null

    mockFetch((url, init) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/matches/match-1') return json(detail)
      if (url === '/api/matches/match-1/share' && init?.method === 'POST') {
        regenerateBody = jsonBody(init)
        return json(rotated)
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/matches/match-1')

    expect(
      await screen.findByRole('heading', { name: 'Foosball · Singles' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Ana')).toBeInTheDocument()
    expect(screen.getByText('Open slot')).toBeInTheDocument()
    expect(screen.getByText('Ana created the match')).toBeInTheDocument()
    expect(screen.getByText(/joined Team B/)).toBeInTheDocument()
    expect(
      screen.getByRole('img', { name: 'QR code for the match share link' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Waiting for players' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Copy link' }))
    expect(writeText).toHaveBeenCalledWith(detail.share.url)
    expect(await screen.findByText('Copied')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Regenerate link' }))
    expect(
      screen.getByText(/The current link will stop working/),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Regenerate' }))

    await waitFor(() => {
      expect(screen.getByLabelText('Match share link URL')).toHaveValue(
        rotated.url,
      )
    })
    expect(regenerateBody).toEqual({ regenerate: true })
  })

  it('submits a single-game result and shows pending feedback without a preview', async () => {
    const user = userEvent.setup()
    const open = fullMatch()
    const pending = fullMatch({
      state: 'pending',
      score: { final: [10, 7] },
      submitted_at: '2026-12-21T10:15:00Z',
      events: [
        ...open.events,
        {
          id: 'event-2',
          type: 'submitted',
          actor_id: 'user-1',
          data: {},
          created_at: '2026-12-21T10:15:00Z',
        },
      ],
    })
    let submitted = false
    let posted: unknown = null

    mockFetch((url, init) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/matches/match-1')
        return json(submitted ? pending : open)
      if (url === '/api/matches/match-1/result' && init?.method === 'POST') {
        posted = jsonBody(init)
        submitted = true
        return json({
          match: { id: 'match-1', state: 'pending' },
          preview: null,
        })
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/matches/match-1')

    await screen.findByRole('heading', { name: 'Submit result' })
    clickTimes('Increase Team A score', 10)
    clickTimes('Increase Team B score', 7)
    const submit = screen.getByRole('button', { name: 'Submit result' })
    expect(submit).toBeEnabled()
    await user.click(submit)

    expect(
      await screen.findByRole('heading', { name: 'Pending verification' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Result submitted. Rating changes are pending until the result is confirmed.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('Ana submitted the result')).toBeInTheDocument()
    expect(posted).toEqual({ final: [10, 7] })
  })

  it('records per-game scores for a series and shows the provisional preview', async () => {
    const user = userEvent.setup()
    const open = fullMatch({ sport: 'table_tennis', best_of: 3 })
    const pending = fullMatch({
      sport: 'table_tennis',
      best_of: 3,
      state: 'pending',
      score: {
        final: [2, 1],
        games: [
          [11, 9],
          [9, 11],
          [11, 7],
        ],
      },
    })
    let submitted = false
    let posted: unknown = null
    const previewResult = {
      scope: 'general',
      rating_before: 1012,
      rating_after: 1026,
      delta: 14,
      leaderboard_position: 3,
      weight: 0.5,
      weight_reason:
        '50%: 35% of recent games were against Ana; single game counts at 50%',
    }

    mockFetch((url, init) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/matches/match-1')
        return json(submitted ? pending : open)
      if (url === '/api/matches/match-1/result' && init?.method === 'POST') {
        posted = jsonBody(init)
        submitted = true
        return json(
          {
            match: { id: 'match-1', state: 'pending' },
            preview: previewResult,
          },
          200,
        )
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/matches/match-1')

    await screen.findByRole('heading', { name: 'Submit result' })
    expect(screen.getByText(/Best of 3: first to 2 games/)).toBeInTheDocument()

    clickTimes('Increase Team A score', 11)
    clickTimes('Increase Team B score', 9)
    await user.click(screen.getByRole('button', { name: 'Record game 1' }))

    clickTimes('Increase Team A score', 9)
    clickTimes('Increase Team B score', 11)
    await user.click(screen.getByRole('button', { name: 'Record game 2' }))

    clickTimes('Increase Team A score', 11)
    clickTimes('Increase Team B score', 7)
    await user.click(screen.getByRole('button', { name: 'Record game 3' }))

    expect(screen.getByText('Series complete: 2–1.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Submit result' }))

    expect(
      await screen.findByText('General rating: +14, you are now #3'),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        /Applied weight: 50% — 50%: 35% of recent games were against Ana/,
      ),
    ).toBeInTheDocument()
    expect(posted).toEqual({
      final: [2, 1],
      games: [
        [11, 9],
        [9, 11],
        [11, 7],
      ],
    })
  })
})

describe('live match updates', () => {
  it('refetches match detail on SSE open and match_updated events', async () => {
    vi.stubGlobal('EventSource', FakeEventSource)
    const initial = matchDetail()
    const joined = fullMatch({
      events: [
        ...matchDetail().events,
        {
          id: 'event-2',
          type: 'joined',
          actor_id: 'user-2',
          data: { side: 'B' },
          created_at: '2026-12-21T10:05:00Z',
        },
      ],
    })
    const pending = fullMatch({
      state: 'pending',
      score: { final: [10, 7] },
      events: [
        ...joined.events,
        {
          id: 'event-3',
          type: 'submitted',
          actor_id: 'user-1',
          data: {},
          created_at: '2026-12-21T10:15:00Z',
        },
      ],
    })
    let current = initial
    let matchGets = 0

    mockFetch((url) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/matches/match-1') {
        matchGets += 1
        return json(current)
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/matches/match-1')

    expect(
      await screen.findByRole('heading', { name: 'Foosball · Singles' }),
    ).toBeInTheDocument()
    await waitFor(() => expect(activeStream()).toBeDefined())
    const stream = activeStream()
    expect(stream.url).toBe('/api/matches/match-1/stream')
    expect(stream.withCredentials).toBe(true)

    const beforeOpen = matchGets
    current = joined
    act(() => stream.emitOpen())

    expect(
      await screen.findByRole('heading', { name: 'Submit result' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Ben')).toBeInTheDocument()
    expect(matchGets).toBeGreaterThan(beforeOpen)

    // Malformed signals are ignored instead of triggering a refetch.
    const beforeInvalid = matchGets
    act(() => stream.emitMatchUpdated('not-json'))
    expect(matchGets).toBe(beforeInvalid)

    const beforeUpdate = matchGets
    current = pending
    act(() =>
      stream.emitMatchUpdated(
        JSON.stringify({
          match_id: 'match-1',
          state: 'pending',
          status: 'score_submitted',
        }),
      ),
    )

    expect(
      await screen.findByRole('heading', { name: 'Pending verification' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Ana submitted the result')).toBeInTheDocument()
    expect(matchGets).toBeGreaterThan(beforeUpdate)
    // Score submission is terminal: the stream closes and is not reopened.
    await waitFor(() => expect(stream.closed).toBe(true))
    expect(
      FakeEventSource.instances.filter((source) => !source.closed),
    ).toHaveLength(0)
  })

  it('does not subscribe to live updates for a non-open match', async () => {
    vi.stubGlobal('EventSource', FakeEventSource)

    mockFetch((url) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/matches/match-1') {
        return json(
          fullMatch({
            state: 'pending',
            score: { final: [10, 7] },
          }),
        )
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/matches/match-1')

    expect(
      await screen.findByRole('heading', { name: 'Pending verification' }),
    ).toBeInTheDocument()
    expect(FakeEventSource.instances).toHaveLength(0)
  })

  it('refetches the public share preview live without a session', async () => {
    vi.stubGlobal('EventSource', FakeEventSource)
    const initial = preview({
      participants: [
        { user_id: 'user-9', name: 'Omar', avatar: null, side: 'A' },
      ],
      open_slots: ['B'],
    })
    let current = initial

    mockFetch((url) => {
      if (url === '/api/me') return unauthorized()
      if (url === '/api/matches/share/share-t1') return json(current)
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/m/share-t1')

    await screen.findByRole('heading', { name: 'Foosball · Singles' })
    await waitFor(() => expect(activeStream()).toBeDefined())
    const stream = activeStream()
    expect(stream.url).toBe('/api/matches/share/share-t1/stream')
    expect(stream.withCredentials).toBe(true)

    current = preview({
      participants: [
        { user_id: 'user-9', name: 'Omar', avatar: null, side: 'A' },
        { user_id: 'user-10', name: 'Cara', avatar: null, side: 'B' },
      ],
      open_slots: [],
    })
    act(() => stream.emitOpen())

    expect(await screen.findByText('This match is full.')).toBeInTheDocument()

    current = preview({ state: 'pending', open_slots: [] })
    act(() =>
      stream.emitMatchUpdated(
        JSON.stringify({
          match_id: 'match-1',
          state: 'pending',
          status: 'score_submitted',
        }),
      ),
    )

    expect(
      await screen.findByText('This match is no longer open for joining.'),
    ).toBeInTheDocument()
    await waitFor(() => expect(stream.closed).toBe(true))
  })

  it('surfaces an invalid share link when rotation closes the stream', async () => {
    vi.stubGlobal('EventSource', FakeEventSource)
    let rotated = false

    mockFetch((url) => {
      if (url === '/api/me') return unauthorized()
      if (url === '/api/matches/share/share-t1') {
        if (rotated) {
          return json(
            { error: { code: 'not_found', message: 'Not found' } },
            404,
          )
        }
        return json(preview())
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/m/share-t1')

    await screen.findByRole('heading', { name: 'Foosball · Singles' })
    await waitFor(() => expect(activeStream()).toBeDefined())
    const stream = activeStream()

    rotated = true
    act(() =>
      stream.emitMatchUpdated(
        JSON.stringify({ match_id: 'match-1', state: 'open' }),
      ),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This share link is invalid or no longer active.',
    )
    await waitFor(() => expect(stream.closed).toBe(true))
  })

  it('refetches when the stream closes terminally', async () => {
    vi.stubGlobal('EventSource', FakeEventSource)
    let rotated = false

    mockFetch((url) => {
      if (url === '/api/me') return unauthorized()
      if (url === '/api/matches/share/share-t1') {
        if (rotated) {
          return json(
            { error: { code: 'not_found', message: 'Not found' } },
            404,
          )
        }
        return json(preview())
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/m/share-t1')

    await screen.findByRole('heading', { name: 'Foosball · Singles' })
    await waitFor(() => expect(activeStream()).toBeDefined())
    const stream = activeStream()

    // A transient error keeps the browser reconnecting without changing state.
    act(() => stream.emitError(false))
    expect(
      screen.getByRole('heading', { name: 'Foosball · Singles' }),
    ).toBeInTheDocument()

    rotated = true
    act(() => stream.emitError(true))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This share link is invalid or no longer active.',
    )
    await waitFor(() => expect(stream.closed).toBe(true))
  })
})

describe('share preview and lobby join', () => {
  it('shows a public preview and sends signed-out join clicks through sign-in', async () => {
    const user = userEvent.setup()
    const shared = preview({
      group: { id: 'group-1', name: 'Demo Group' },
    })

    mockFetch((url) => {
      if (url === '/api/me') return unauthorized()
      if (url === '/api/matches/share/share-t1') return json(shared)
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/m/share-t1')

    expect(
      await screen.findByRole('heading', { name: 'Foosball · Singles' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Group match · Demo Group')).toBeInTheDocument()
    expect(screen.getByText('Ana')).toBeInTheDocument()
    expect(screen.getByText('Open slot')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Join Team A' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Join Team B' })).toBeEnabled()
    expect(
      screen.getByText(
        'Only current members of Demo Group can join this match.',
      ),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Join Team B' }))

    expect(
      await screen.findByRole('heading', { name: 'Tabclash' }),
    ).toBeInTheDocument()
    expect(sessionStorage.getItem('tabclash:redirect')).toBe(
      '/m/share-t1?join=B',
    )
  })

  it('returns to the share link after sign-in and auto-joins the selected side', async () => {
    let signedIn = false
    let joinBody: unknown = null
    const joined = fullMatch()
    sessionStorage.setItem('tabclash:redirect', '/m/share-t1?join=B')

    mockFetch((url, init) => {
      if (url === '/api/me') return signedIn ? json(baseMe) : unauthorized()
      if (url.startsWith('/api/auth/google/callback')) {
        signedIn = true
        return json({})
      }
      if (url === '/api/matches/share/share-t1') return json(preview())
      if (
        url === '/api/matches/share/share-t1/join' &&
        init?.method === 'POST'
      ) {
        joinBody = jsonBody(init)
        return json(joined)
      }
      if (url === '/api/matches/match-1') return json(joined)
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/auth/callback/google?code=abc&state=xyz')

    expect(
      await screen.findByRole('heading', { name: 'Foosball · Singles' }),
    ).toBeInTheDocument()
    expect(joinBody).toEqual({ side: 'B' })
    expect(
      await screen.findByRole('img', {
        name: 'QR code for the match share link',
      }),
    ).toBeInTheDocument()
    expect(sessionStorage.length).toBe(0)
  })

  it('does not auto-join from a crafted join query parameter', async () => {
    const fetchMock = mockFetch((url) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/matches/share/share-t1') {
        return json(
          preview({
            participants: [
              { user_id: 'user-9', name: 'Omar', avatar: null, side: 'A' },
            ],
          }),
        )
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/m/share-t1?join=B')

    expect(
      await screen.findByRole('button', { name: 'Join Team B' }),
    ).toBeEnabled()
    expect(
      fetchMock.mock.calls.some(([url]) => String(url).includes('/join')),
    ).toBe(false)
  })

  it('explains non-member group join errors', async () => {
    const user = userEvent.setup()
    const shared = preview({
      group: { id: 'group-1', name: 'Demo Group' },
      participants: [
        { user_id: 'user-9', name: 'Omar', avatar: null, side: 'A' },
      ],
    })

    mockFetch((url, init) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/matches/share/share-t1') return json(shared)
      if (
        url === '/api/matches/share/share-t1/join' &&
        init?.method === 'POST'
      ) {
        return json({ error: { code: 'forbidden', message: 'Forbidden' } }, 403)
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/m/share-t1')

    await screen.findByRole('heading', { name: 'Foosball · Singles' })
    await user.click(screen.getByRole('button', { name: 'Join Team B' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Only members of this group can join. Ask a group admin for an invite.',
    )
  })

  it('shows a general match preview and explains a full side conflict', async () => {
    const user = userEvent.setup()
    const shared = preview({
      participants: [
        { user_id: 'user-9', name: 'Omar', avatar: null, side: 'A' },
      ],
    })

    mockFetch((url, init) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/matches/share/share-t1') return json(shared)
      if (
        url === '/api/matches/share/share-t1/join' &&
        init?.method === 'POST'
      ) {
        return json({ error: { code: 'conflict', message: 'Conflict' } }, 409)
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/m/share-t1')

    expect(
      await screen.findByText(
        'General match · counts only for the general board.',
      ),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Join Team B' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That team is full or the match is no longer open.',
    )
  })
})
