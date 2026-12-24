import { act, cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  GroupDetail,
  Match,
  MatchDetail,
  MatchSnapshot,
} from '../api/types'
import { appDefaults, json, me, mockFetch, renderAt } from '../test/harness'

beforeEach(() => {
  vi.stubGlobal('EventSource', FakeEventSource)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  sessionStorage.clear()
  localStorage.clear()
  FakeEventSource.instances = []
})

class FakeEventSource {
  static instances: FakeEventSource[] = []

  readonly url: string
  readonly withCredentials: boolean
  onopen: ((event: Event) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  readyState = 0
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
    if (!listener) return
    const current = this.listeners.get(type) ?? []
    current.push(listener)
    this.listeners.set(type, current)
  }

  close() {
    this.closed = true
    this.readyState = 2
  }

  emitOpen() {
    this.readyState = 1
    this.onopen?.(new Event('open'))
  }

  emitError() {
    this.readyState = 2
    this.onerror?.(new Event('error'))
  }

  emitSnapshot(snapshot: MatchSnapshot) {
    const event = new MessageEvent('match_updated', {
      data: JSON.stringify(snapshot),
    })
    for (const listener of this.listeners.get('match_updated') ?? []) {
      if (typeof listener === 'function') {
        listener(event)
      } else {
        listener.handleEvent(event)
      }
    }
  }
}

async function activeStream(): Promise<FakeEventSource> {
  let stream: FakeEventSource | undefined
  await waitFor(() => {
    const active = FakeEventSource.instances.filter((source) => !source.closed)
    expect(active).toHaveLength(1)
    stream = active[0]
  })
  return stream as FakeEventSource
}

function jsonBody(init?: RequestInit): unknown {
  return JSON.parse(String(init?.body ?? 'null'))
}

function apiError(status: number, code: string, message: string): Response {
  return json({ error: { code, message } }, status)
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

function matchList(overrides: Partial<Match> = {}): Match {
  return {
    id: 'match-1',
    group_id: 'group-1',
    created_by: 'user-2',
    submitted_by: null,
    sport: 'foosball',
    format: 'singles',
    state: 'open',
    best_of: 1,
    score: null,
    friendly: false,
    has_open_dispute: false,
    revision: 1,
    created_at: '2026-12-21T10:00:00Z',
    submitted_at: null,
    valid_at: null,
    participants: [
      {
        user_id: 'user-2',
        name: 'Ben',
        avatar: null,
        side: 'A',
        accepted_at: '2026-12-21T10:00:00Z',
      },
    ],
    open_slots: ['B'],
    ...overrides,
  }
}

function matchDetail(overrides: Partial<MatchDetail> = {}): MatchDetail {
  return {
    ...matchList(),
    events: [
      {
        id: 'event-1',
        type: 'created',
        actor_id: 'user-2',
        data: { friendly: false },
        created_at: '2026-12-21T10:00:00Z',
      },
    ],
    open_dispute: null,
    can_resolve: false,
    can_edit: false,
    ...overrides,
  }
}

function fullPending(overrides: Partial<MatchDetail> = {}): MatchDetail {
  return matchDetail({
    state: 'pending',
    submitted_by: 'user-2',
    submitted_at: '2026-12-21T10:20:00Z',
    score: { final: [10, 7] },
    participants: [
      {
        user_id: 'user-2',
        name: 'Ben',
        avatar: null,
        side: 'A',
        accepted_at: '2026-12-21T10:00:00Z',
      },
      {
        user_id: 'user-1',
        name: 'Ana',
        avatar: null,
        side: 'B',
        accepted_at: '2026-12-21T10:01:00Z',
      },
    ],
    open_slots: [],
    events: [
      {
        id: 'event-1',
        type: 'created',
        actor_id: 'user-2',
        data: { friendly: false },
        created_at: '2026-12-21T10:00:00Z',
      },
      {
        id: 'event-2',
        type: 'submitted',
        actor_id: 'user-2',
        data: {},
        created_at: '2026-12-21T10:20:00Z',
      },
    ],
    ...overrides,
  })
}

function compactFrom(match: MatchDetail, revision: number) {
  return {
    match_id: match.id,
    state: match.state,
    revision,
    match: {
      score: match.score,
      submitted_by: match.submitted_by,
      submitted_at: match.submitted_at,
      participants: match.participants.map((p) => ({
        user_id: p.user_id,
        name: p.name,
        side: p.side,
      })),
      open_slots: match.open_slots,
      has_open_dispute: match.has_open_dispute,
      events: match.events.map((e) => ({
        id: e.id,
        type: e.type,
        actor_id: e.actor_id,
        created_at: e.created_at,
      })),
    },
  }
}

describe('group match creation', () => {
  it('creates a friendly group match and opens it', async () => {
    const user = userEvent.setup()
    let posted: unknown = null
    let postedURL = ''
    const created = matchDetail({
      id: 'match-new',
      friendly: true,
      revision: 1,
    })
    const adminsOnly = groupDetail({
      id: 'group-2',
      name: 'Admins Only',
      role: 'member',
      settings: { ...defaultSettings, match_creation: 'admins' },
    })

    mockFetch((url, init) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/groups') {
        return json({
          groups: [
            {
              id: 'group-1',
              name: 'Demo Group',
              description: '',
              role: 'member',
            },
            {
              id: 'group-2',
              name: 'Admins Only',
              description: '',
              role: 'member',
            },
          ],
        })
      }
      if (url === '/api/groups/group-1') return json(groupDetail())
      if (url === '/api/groups/group-2') return json(adminsOnly)
      if (url === '/api/groups/group-1/matches' && init?.method === 'POST') {
        posted = jsonBody(init)
        postedURL = url
        return json(created, 201)
      }
      if (url === '/api/matches/match-new') return json(created)
      return (
        appDefaults(url) ??
        (() => {
          throw new Error(`unexpected request: ${url}`)
        })()
      )
    })

    renderAt('/matches/new?group=group-1')

    expect(
      await screen.findByRole('heading', { name: 'New match' }),
    ).toBeInTheDocument()
    expect(
      await screen.findByRole('combobox', { name: 'Group' }),
    ).toHaveTextContent('Demo Group')

    await user.click(screen.getByRole('switch', { name: 'Friendly match' }))
    await user.click(screen.getByRole('button', { name: 'Create match' }))

    expect(
      await screen.findByRole('heading', { name: 'Foosball · Singles' }),
    ).toBeInTheDocument()
    expect(postedURL).toBe('/api/groups/group-1/matches')
    expect(posted).toEqual({
      sport: 'foosball',
      format: 'singles',
      best_of: 1,
      friendly: true,
    })
    expect(screen.getByText('Friendly')).toBeInTheDocument()
  })

  it('explains when no groups allow match creation', async () => {
    mockFetch((url) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/groups') return json({ groups: [] })
      return (
        appDefaults(url) ??
        (() => {
          throw new Error(`unexpected request: ${url}`)
        })()
      )
    })

    renderAt('/matches/new')

    expect(await screen.findByText(/can't create a match/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Your groups' })).toHaveAttribute(
      'href',
      '/groups',
    )
  })
})

describe('match detail and direct joining', () => {
  it('shows the authenticated invite link and QR during an open match', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })
    const open = matchDetail({
      friendly: true,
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
    })

    mockFetch((url) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/matches/match-1') return json(open)
      if (url === '/api/groups/group-1') return json(groupDetail())
      return (
        appDefaults(url) ??
        (() => {
          throw new Error(`unexpected request: ${url}`)
        })()
      )
    })

    renderAt('/matches/match-1')

    expect(
      await screen.findByRole('heading', { name: 'Foosball · Singles' }),
    ).toBeInTheDocument()
    const url = `${window.location.origin}/matches/match-1`
    expect(screen.getByLabelText('Match link URL')).toHaveValue(url)
    expect(
      screen.getByRole('img', { name: 'QR code for the match link' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: /share link/i }),
    ).not.toBeInTheDocument()
    expect(screen.queryByText(/head-to-head/i)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Copy link' }))
    expect(writeText).toHaveBeenCalledWith(url)
  })

  it('lets a non-participant join a chosen open team from match detail', async () => {
    const user = userEvent.setup()
    let joined: unknown = null
    const open = matchDetail({
      format: 'doubles',
      participants: [
        {
          user_id: 'user-2',
          name: 'Ben',
          avatar: null,
          side: 'A',
          accepted_at: '2026-12-21T10:00:00Z',
        },
      ],
      open_slots: ['A', 'B'],
    })
    const afterJoin = matchDetail({
      format: 'doubles',
      revision: 2,
      participants: [
        ...open.participants,
        {
          user_id: 'user-1',
          name: 'Ana',
          avatar: null,
          side: 'B',
          accepted_at: '2026-12-21T10:05:00Z',
        },
      ],
      open_slots: ['A'],
    })

    mockFetch((url, init) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/matches/match-1' && init?.method === 'POST')
        return json({})
      if (url === '/api/matches/match-1') return json(open)
      if (url === '/api/matches/match-1/join' && init?.method === 'POST') {
        joined = jsonBody(init)
        return json(afterJoin)
      }
      if (url === '/api/groups/group-1') return json(groupDetail())
      return (
        appDefaults(url) ??
        (() => {
          throw new Error(`unexpected request: ${url}`)
        })()
      )
    })

    renderAt('/matches/match-1')

    expect(
      await screen.findByRole('heading', { name: 'Join this match' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Join Team A' }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Join Team B' }))

    expect(joined).toEqual({ side: 'B' })
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: 'Join this match' }),
      ).not.toBeInTheDocument()
    })
    expect(screen.getByText('Ana')).toBeInTheDocument()
  })

  it('randomly quick-joins an open card from the group feed', async () => {
    const user = userEvent.setup()
    vi.spyOn(Math, 'random').mockReturnValue(0.9)
    let joined: unknown = null
    const openCard = matchList({
      format: 'doubles',
      open_slots: ['A', 'B'],
    })
    const afterJoin = matchDetail({
      format: 'doubles',
      revision: 2,
      participants: [
        ...openCard.participants,
        {
          user_id: 'user-1',
          name: 'Ana',
          avatar: null,
          side: 'B',
          accepted_at: '2026-12-21T10:05:00Z',
        },
      ],
      open_slots: ['A'],
    })

    mockFetch((url, init) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/groups/group-1') return json(groupDetail())
      if (url === '/api/groups/group-1/members') return json({ members: [] })
      if (url === '/api/groups/group-1/matches') {
        return json({ matches: [openCard], next_cursor: null })
      }
      if (url === '/api/matches/match-1/join' && init?.method === 'POST') {
        joined = jsonBody(init)
        return json(afterJoin)
      }
      if (url === '/api/matches/match-1') return json(afterJoin)
      return (
        appDefaults(url) ??
        (() => {
          throw new Error(`unexpected request: ${url}`)
        })()
      )
    })

    renderAt('/groups/group-1')

    expect(
      await screen.findByRole('heading', { name: 'Demo Group' }),
    ).toBeInTheDocument()
    const joinButton = await screen.findByRole('button', { name: 'Join match' })
    await user.click(joinButton)

    expect(joined).toEqual({ side: 'B' })
    expect(
      await screen.findByRole('heading', { name: 'Foosball · Doubles' }),
    ).toBeInTheDocument()
  })
})

describe('match verification and admin actions', () => {
  it('lets the opposing participant explicitly confirm a pending result', async () => {
    const user = userEvent.setup()
    let current = fullPending()
    let confirmed = false

    mockFetch((url, init) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/matches/match-1') return json(current)
      if (url === '/api/groups/group-1') return json(groupDetail())
      if (url === '/api/matches/match-1/confirm' && init?.method === 'POST') {
        confirmed = true
        const next = fullPending({
          state: 'valid',
          revision: 2,
          confirmed_by: 'user-1',
          confirmed_at: '2026-12-21T10:25:00Z',
        })
        current = next
        return json({ match: { id: 'match-1', state: 'valid' }, preview: null })
      }
      return (
        appDefaults(url) ??
        (() => {
          throw new Error(`unexpected request: ${url}`)
        })()
      )
    })

    renderAt('/matches/match-1')

    expect(
      await screen.findByRole('button', { name: 'Confirm result' }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Confirm result' }))
    expect(
      screen.getByRole('button', { name: 'Yes, confirm result' }),
    ).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Yes, confirm result' }),
    )

    expect(confirmed).toBe(true)
    expect(
      await screen.findByText('This result is final and agreed.'),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Confirm result' }),
    ).not.toBeInTheDocument()
  })

  it('lets the opposing participant dispute with a reason', async () => {
    const user = userEvent.setup()
    let disputeBody: unknown = null
    const pending = fullPending()

    mockFetch((url, init) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/matches/match-1') return json(pending)
      if (url === '/api/groups/group-1') return json(groupDetail())
      if (url === '/api/matches/match-1/dispute' && init?.method === 'POST') {
        disputeBody = jsonBody(init)
        return json({
          match: { id: 'match-1', state: 'disputed' },
          dispute: {
            id: 'dispute-1',
            match_id: 'match-1',
            opened_by: 'user-1',
            reason: 'The score was wrong',
            status: 'open',
            resolution: null,
            resolved_by: null,
            resolved_at: null,
            created_at: '2026-12-21T10:30:00Z',
          },
        })
      }
      return (
        appDefaults(url) ??
        (() => {
          throw new Error(`unexpected request: ${url}`)
        })()
      )
    })

    renderAt('/matches/match-1')

    await user.click(
      await screen.findByRole('button', { name: 'Dispute result' }),
    )
    await user.type(
      screen.getByLabelText('Reason (optional)'),
      'The score was wrong',
    )
    await user.click(screen.getByRole('button', { name: 'Submit dispute' }))

    expect(disputeBody).toEqual({ reason: 'The score was wrong' })
    expect(await screen.findByText('The score was wrong')).toBeInTheDocument()
    expect(screen.getByText(/Waiting for a group admin/i)).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Dispute result' }),
    ).not.toBeInTheDocument()
  })

  it('lets a group owner resolve a disputed match as valid', async () => {
    const user = userEvent.setup()
    const disputed = fullPending({
      state: 'disputed',
      has_open_dispute: true,
      revision: 3,
      can_resolve: true,
      can_edit: true,
      open_dispute: {
        id: 'dispute-1',
        match_id: 'match-1',
        opened_by: 'user-1',
        reason: 'Wrong score',
        status: 'open',
        resolution: null,
        resolved_by: null,
        resolved_at: null,
        created_at: '2026-12-21T10:30:00Z',
      },
    })
    let current = disputed
    let resolvedBody: unknown = null

    mockFetch((url, init) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/matches/match-1') return json(current)
      if (url === '/api/groups/group-1')
        return json(groupDetail({ role: 'owner' }))
      if (url === '/api/matches/match-1/resolve' && init?.method === 'POST') {
        resolvedBody = jsonBody(init)
        current = fullPending({ state: 'valid', revision: 4 })
        return json({ match: { id: 'match-1', state: 'valid' }, preview: null })
      }
      return (
        appDefaults(url) ??
        (() => {
          throw new Error(`unexpected request: ${url}`)
        })()
      )
    })

    renderAt('/matches/match-1')

    expect(await screen.findByText('Wrong score')).toBeInTheDocument()
    await user.click(
      await screen.findByRole('button', { name: 'Resolve valid' }),
    )
    await user.click(
      screen.getByRole('button', { name: 'Yes, resolve as valid' }),
    )

    expect(resolvedBody).toEqual({ resolution: 'valid' })
    expect(
      await screen.findByText('This result is final and agreed.'),
    ).toBeInTheDocument()
  })

  it('uses API permission flags rather than group role for resolve and edit actions', async () => {
    const disputed = fullPending({
      state: 'disputed',
      has_open_dispute: true,
      revision: 3,
      can_resolve: false,
      can_edit: false,
      open_dispute: {
        id: 'dispute-1',
        match_id: 'match-1',
        opened_by: 'user-1',
        reason: 'Wrong score',
        status: 'open',
        resolution: null,
        resolved_by: null,
        resolved_at: null,
        created_at: '2026-12-21T10:30:00Z',
      },
    })

    mockFetch((url) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/matches/match-1') return json(disputed)
      if (url === '/api/groups/group-1') {
        return json(groupDetail({ role: 'owner' }))
      }
      return (
        appDefaults(url) ??
        (() => {
          throw new Error(`unexpected request: ${url}`)
        })()
      )
    })

    renderAt('/matches/match-1')

    expect(await screen.findByText('Wrong score')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Resolve valid' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Edit result' }),
    ).not.toBeInTheDocument()
    expect(screen.getByText(/Waiting for a group admin/i)).toBeInTheDocument()
  })

  it('lets a group owner edit and finalize a pending result', async () => {
    const user = userEvent.setup()
    let current = fullPending({ can_edit: true, can_resolve: true })
    let patched: unknown = null

    mockFetch((url, init) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/matches/match-1' && init?.method === 'PATCH') {
        patched = jsonBody(init)
        current = fullPending({
          state: 'voided',
          revision: 2,
          can_edit: true,
          can_resolve: true,
        })
        return json(current)
      }
      if (url === '/api/matches/match-1') return json(current)
      if (url === '/api/groups/group-1')
        return json(groupDetail({ role: 'owner' }))
      return (
        appDefaults(url) ??
        (() => {
          throw new Error(`unexpected request: ${url}`)
        })()
      )
    })

    renderAt('/matches/match-1')

    await user.click(await screen.findByRole('button', { name: 'Edit result' }))
    await screen.findByRole('heading', { name: 'Edit result' })
    await user.selectOptions(screen.getByLabelText('State'), 'voided')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(patched).toEqual({ score: { final: [10, 7] }, state: 'voided' })
    expect(
      await screen.findByText(/This result was voided/i),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Edit result' }),
    ).not.toBeInTheDocument()
  })

  it('shows a friendly match_too_short error when submission is too early', async () => {
    const user = userEvent.setup()
    const now = Date.now()
    const open = matchDetail({
      participants: [
        {
          user_id: 'user-1',
          name: 'Ana',
          avatar: null,
          side: 'A',
          accepted_at: new Date(now - 120_000).toISOString(),
        },
        {
          user_id: 'user-2',
          name: 'Ben',
          avatar: null,
          side: 'B',
          accepted_at: new Date(now - 120_000).toISOString(),
        },
      ],
      open_slots: [],
      created_at: new Date(now - 120_000).toISOString(),
    })

    mockFetch((url, init) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/matches/match-1') return json(open)
      if (url === '/api/groups/group-1') return json(groupDetail())
      if (url === '/api/matches/match-1/result' && init?.method === 'POST') {
        return apiError(409, 'match_too_short', 'too soon')
      }
      return (
        appDefaults(url) ??
        (() => {
          throw new Error(`unexpected request: ${url}`)
        })()
      )
    })

    renderAt('/matches/match-1')

    const submit = await screen.findByRole('button', { name: 'Submit result' })
    expect(submit).toBeDisabled()
    for (let i = 0; i < 10; i += 1) {
      await user.click(
        screen.getByRole('button', { name: 'Increase Team A score' }),
      )
    }
    for (let i = 0; i < 7; i += 1) {
      await user.click(
        screen.getByRole('button', { name: 'Increase Team B score' }),
      )
    }
    expect(submit).toBeEnabled()
    await user.click(submit)

    expect(
      await screen.findByText(/Give it a few more seconds/i),
    ).toBeInTheDocument()
  })
})

describe('match live updates', () => {
  it('merges compact snapshots and ignores stale revisions', async () => {
    let current = matchDetail({
      state: 'open',
      revision: 5,
      participants: [
        {
          user_id: 'user-2',
          name: 'Ben',
          avatar: 'https://example.com/ben.png',
          side: 'A',
          accepted_at: '2026-12-21T10:00:00Z',
        },
        {
          user_id: 'user-1',
          name: 'Ana',
          avatar: null,
          side: 'B',
          accepted_at: '2026-12-21T10:01:00Z',
        },
      ],
      open_slots: [],
    })
    const pending = fullPending({ revision: 6 })
    const disputed = fullPending({
      state: 'disputed',
      revision: 7,
      has_open_dispute: true,
      open_dispute: {
        id: 'dispute-1',
        match_id: 'match-1',
        opened_by: 'user-1',
        reason: 'Snapshot hidden reason',
        status: 'open',
        resolution: null,
        resolved_by: null,
        resolved_at: null,
        created_at: '2026-12-21T10:30:00Z',
      },
    })

    const invalidated = vi.fn()

    mockFetch((url) => {
      invalidated()
      if (url === '/api/me') return json(me)
      if (url === '/api/matches/match-1') return json(current)
      if (url === '/api/groups/group-1') return json(groupDetail())
      return (
        appDefaults(url) ??
        (() => {
          throw new Error(`unexpected request: ${url}`)
        })()
      )
    })

    renderAt('/matches/match-1')
    await screen.findByRole('heading', { name: 'Foosball · Singles' })
    const stream = await activeStream()
    expect(stream.url).toBe('/api/matches/match-1/stream')

    // Stale revision must not change state.
    act(() => {
      stream.emitSnapshot(compactFrom(pending, 4))
    })
    expect(screen.queryByText('Pending verification')).not.toBeInTheDocument()

    // New pending snapshot updates state without a REST refetch.
    act(() => {
      stream.emitSnapshot(compactFrom(pending, 6))
    })
    expect(await screen.findByText('Pending verification')).toBeInTheDocument()
    expect(screen.getByText('Pending verification')).toBeInTheDocument()

    // A new open dispute needs its reason from REST.
    current = disputed
    act(() => {
      stream.emitSnapshot(compactFrom(disputed, 7))
    })
    expect(
      await screen.findByText('Snapshot hidden reason'),
    ).toBeInTheDocument()
  })

  it('stops the stream on terminal snapshots and refetches full detail', async () => {
    let current = fullPending({ revision: 2 })

    mockFetch((url) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/matches/match-1') return json(current)
      if (url === '/api/groups/group-1') return json(groupDetail())
      return (
        appDefaults(url) ??
        (() => {
          throw new Error(`unexpected request: ${url}`)
        })()
      )
    })

    renderAt('/matches/match-1')
    await screen.findByText('Pending verification')
    const stream = await activeStream()

    const valid = fullPending({
      state: 'valid',
      revision: 3,
      confirmed_by: 'user-1',
      confirmed_at: '2026-12-21T10:25:00Z',
    })
    current = valid
    act(() => {
      stream.emitSnapshot(compactFrom(valid, 3))
    })

    expect(
      await screen.findByText('This result is final and agreed.'),
    ).toBeInTheDocument()
    expect(stream.closed).toBe(true)
    expect(FakeEventSource.instances).toHaveLength(1)
  })

  it('shows a paused state with retry after a failed reconnect probe', async () => {
    let failProbe = false
    let calls = 0

    mockFetch((url) => {
      if (url === '/api/me') return json(me)
      if (url === '/api/matches/match-1') {
        calls += 1
        if (failProbe) return apiError(503, 'unavailable', 'down')
        return json(fullPending())
      }
      if (url === '/api/groups/group-1') return json(groupDetail())
      return (
        appDefaults(url) ??
        (() => {
          throw new Error(`unexpected request: ${url}`)
        })()
      )
    })

    renderAt('/matches/match-1')
    await screen.findByText('Pending verification')
    const stream = await activeStream()

    failProbe = true
    await act(async () => {
      stream.emitError()
    })

    expect(await screen.findByText('Live updates paused.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
    expect(calls).toBeGreaterThanOrEqual(2)
  })
})
