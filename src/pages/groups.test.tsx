import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { GroupDetail, GroupMember } from '../api/types'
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
})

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

function ownerMembers(): GroupMember[] {
  return [
    {
      user_id: 'user-9',
      name: 'Omar',
      avatar: null,
      role: 'owner',
      joined_at: '2026-12-20T10:00:00Z',
    },
    {
      user_id: 'user-1',
      name: 'Ana',
      avatar: null,
      role: 'admin',
      joined_at: '2026-12-20T10:01:00Z',
    },
    {
      user_id: 'user-2',
      name: 'Ben',
      avatar: null,
      role: 'admin',
      joined_at: '2026-12-20T10:02:00Z',
    },
    {
      user_id: 'user-3',
      name: 'Cara',
      avatar: null,
      role: 'member',
      joined_at: '2026-12-20T10:03:00Z',
    },
  ]
}

function noContent(): Response {
  return new Response(null, { status: 204 })
}

function jsonBody(init?: RequestInit): unknown {
  return JSON.parse(String(init?.body ?? 'null'))
}

describe('group onboarding', () => {
  it('creates a group with the chosen sport settings and lands on its page', async () => {
    const user = userEvent.setup()
    let posted: unknown = null
    let patched: unknown = null
    const created = groupDetail({
      id: 'group-2',
      name: 'Office',
      description: 'Desk foosball',
      role: 'owner',
    })

    mockFetch((url, init) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/groups' && init?.method === 'POST') {
        posted = jsonBody(init)
        return json(created, 201)
      }
      if (url === '/api/groups/group-2' && init?.method === 'PATCH') {
        patched = jsonBody(init)
        return json(created)
      }
      if (url === '/api/groups') return json({ groups: [] })
      if (url === '/api/groups/group-2') return json(created)
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/onboarding')

    expect(
      await screen.findByRole('heading', { name: 'Welcome, Ana' }),
    ).toBeInTheDocument()

    await user.type(screen.getByLabelText('Group name'), '  Office  ')
    await user.type(
      screen.getByLabelText('Description (optional)'),
      'Desk foosball',
    )
    await user.click(screen.getByRole('button', { name: 'Continue' }))

    expect(
      screen.getByRole('heading', { name: 'What does your group play?' }),
    ).toBeInTheDocument()

    await user.click(screen.getByLabelText('Table tennis'))
    await user.click(screen.getByLabelText('Foosball best of'))
    await user.click(screen.getByRole('option', { name: '5' }))
    await user.click(screen.getByRole('button', { name: 'Create group' }))

    expect(
      await screen.findByRole('heading', { name: 'Office' }),
    ).toBeInTheDocument()
    expect(posted).toEqual({ name: 'Office', description: 'Desk foosball' })
    expect(patched).toEqual({
      name: 'Office',
      description: 'Desk foosball',
      settings: {
        sports: {
          foosball: { enabled: true, best_of: 5 },
          table_tennis: { enabled: false, best_of: 'any' },
        },
      },
    })
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute(
      'href',
      '/groups/group-2/settings',
    )
    expect(
      screen.queryByRole('link', { name: 'Manage invite link' }),
    ).not.toBeInTheDocument()
  })

  it('lets a user with existing groups create another group', async () => {
    const user = userEvent.setup()
    let posted: unknown = null
    let patched: unknown = null
    const existing = {
      id: 'group-1',
      name: 'Demo Group',
      description: 'Friday nights',
      role: 'owner',
    }
    const created = groupDetail({
      id: 'group-4',
      name: 'Second Group',
      description: '',
      role: 'owner',
    })

    mockFetch((url, init) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/groups' && init?.method === 'POST') {
        posted = jsonBody(init)
        return json(created, 201)
      }
      if (url === '/api/groups/group-4' && init?.method === 'PATCH') {
        patched = jsonBody(init)
        return json(created)
      }
      if (url === '/api/groups') return json({ groups: [existing] })
      if (url === '/api/groups/group-4') return json(created)
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/groups')

    expect(await screen.findByText('Demo Group')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Create group' }))

    expect(
      await screen.findByRole('heading', { name: 'Create a group' }),
    ).toBeInTheDocument()

    await user.type(screen.getByLabelText('Group name'), 'Second Group')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await user.click(screen.getByRole('button', { name: 'Create group' }))

    expect(
      await screen.findByRole('heading', { name: 'Second Group' }),
    ).toBeInTheDocument()
    expect(posted).toEqual({ name: 'Second Group', description: '' })
    expect(patched).toEqual({
      name: 'Second Group',
      description: '',
      settings: {
        sports: {
          foosball: { enabled: true, best_of: 'any' },
          table_tennis: { enabled: true, best_of: 'any' },
        },
      },
    })
  })

  it('validates the group name before continuing', async () => {
    const user = userEvent.setup()
    const fetchMock = mockFetch((url) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/groups') return json({ groups: [] })
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/onboarding')
    await screen.findByRole('heading', { name: 'Welcome, Ana' })

    await user.click(screen.getByRole('button', { name: 'Continue' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Enter a name for your group.',
    )
    expect(
      fetchMock.mock.calls.some(([, init]) => init?.method === 'POST'),
    ).toBe(false)
  })

  it('does not create the group when no sport is enabled', async () => {
    const user = userEvent.setup()
    const fetchMock = mockFetch((url) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/groups') return json({ groups: [] })
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/onboarding')
    await screen.findByRole('heading', { name: 'Welcome, Ana' })

    await user.type(screen.getByLabelText('Group name'), 'Office')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await user.click(screen.getByLabelText('Foosball'))
    await user.click(screen.getByLabelText('Table tennis'))
    await user.click(screen.getByRole('button', { name: 'Create group' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Keep at least one sport enabled.',
    )
    expect(
      fetchMock.mock.calls.some(([, init]) => init?.method === 'POST'),
    ).toBe(false)
  })
})

describe('invite links', () => {
  it('joins via an invite link and lands on the group', async () => {
    const joined = groupDetail({
      id: 'group-3',
      name: 'Joined Group',
      role: 'member',
    })
    let joinCalls = 0

    mockFetch((url, init) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/invites/tok-1/join' && init?.method === 'POST') {
        joinCalls += 1
        return json(joined)
      }
      if (url === '/api/groups/group-3') return json(joined)
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/join/tok-1')

    expect(
      await screen.findByRole('heading', { name: 'Joined Group' }),
    ).toBeInTheDocument()
    expect(joinCalls).toBe(1)
  })

  it('remembers an invite link across the sign-in redirect', async () => {
    mockFetch((url) => {
      if (url === '/api/me') return unauthorized()
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/join/tok-9')

    expect(
      await screen.findByRole('heading', { name: 'Tabclash' }),
    ).toBeInTheDocument()
    expect(sessionStorage.getItem('tabclash:redirect')).toBe('/join/tok-9')
  })

  it('finishes a remembered invite link after the OIDC callback', async () => {
    let signedIn = false
    const joined = groupDetail({
      id: 'group-9',
      name: 'Invited Group',
      role: 'member',
    })
    sessionStorage.setItem('tabclash:redirect', '/join/tok-9')

    mockFetch((url, init) => {
      if (url === '/api/me') return signedIn ? json(baseMe) : unauthorized()
      if (url.startsWith('/api/auth/google/callback')) {
        signedIn = true
        return json({})
      }
      if (url === '/api/invites/tok-9/join' && init?.method === 'POST') {
        return json(joined)
      }
      if (url === '/api/groups/group-9') return json(joined)
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/auth/callback/google?code=abc&state=xyz')

    expect(
      await screen.findByRole('heading', { name: 'Invited Group' }),
    ).toBeInTheDocument()
    expect(sessionStorage.length).toBe(0)
  })

  it('shows a clear message when the invite link is invalid', async () => {
    mockFetch((url, init) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/invites/bad/join' && init?.method === 'POST') {
        return json({ error: { code: 'not_found', message: 'Not found' } }, 404)
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/join/bad')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This invite link is invalid or no longer active.',
    )
  })
})

describe('group page', () => {
  it('does not show the invite link on the group page and lets members leave', async () => {
    const user = userEvent.setup()
    const group = groupDetail({
      role: 'member',
      invite: { active: true, token: 'tok-1' },
    })
    const fetchMock = mockFetch((url, init) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/groups/group-1') return json(group)
      if (url === '/api/groups/group-1/members') {
        return json({ members: ownerMembers() })
      }
      if (url === '/api/groups/group-1/matches') {
        return json({ matches: [], next_cursor: null })
      }
      if (
        url === '/api/groups/group-1/members/user-1' &&
        init?.method === 'DELETE'
      ) {
        return noContent()
      }
      if (url === '/api/groups') return json({ groups: [] })
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/groups/group-1')

    expect(
      await screen.findByRole('heading', { name: 'Demo Group' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Members' })).toHaveAttribute(
      'href',
      '/groups/group-1/members',
    )
    expect(
      screen.queryByRole('link', { name: 'Settings' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Invite link URL')).not.toBeInTheDocument()
    expect(screen.queryByText('/join/tok-1')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Leave group' }))
    await user.click(screen.getByRole('button', { name: 'Leave group' }))

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([url, init]) =>
            url === '/api/groups/group-1/members/user-1' &&
            init?.method === 'DELETE',
        ),
      ).toBe(true)
    })
    expect(
      await screen.findByRole('heading', { name: 'Your groups' }),
    ).toBeInTheDocument()
  })

  it('shows admin navigation without an invite link on the matches page', async () => {
    mockFetch((url) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/groups/group-1') {
        return json(groupDetail({ role: 'owner', invite: null }))
      }
      if (url === '/api/groups/group-1/members') {
        return json({ members: ownerMembers() })
      }
      if (url === '/api/groups/group-1/matches') {
        return json({ matches: [], next_cursor: null })
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/groups/group-1')

    expect(
      await screen.findByRole('link', { name: 'Settings' }),
    ).toHaveAttribute('href', '/groups/group-1/settings')
    expect(
      screen.queryByRole('link', { name: 'Manage invite link' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Invite link URL')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Leave group' }),
    ).not.toBeInTheDocument()
  })
})

describe('member management', () => {
  it('lets admins promote and remove members, while members only see the list', async () => {
    const user = userEvent.setup()
    const fetchMock = mockFetch((url, init) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/groups/group-1') {
        return json(groupDetail({ role: 'admin' }))
      }
      if (url === '/api/groups/group-1/members') {
        return json({ members: ownerMembers() })
      }
      if (
        url === '/api/groups/group-1/members/user-3' &&
        init?.method === 'PATCH'
      ) {
        return json({ user_id: 'user-3', role: 'admin' })
      }
      if (
        url === '/api/groups/group-1/members/user-2' &&
        init?.method === 'DELETE'
      ) {
        return noContent()
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/groups/group-1/members')

    expect(
      await screen.findByRole('heading', { name: 'Members' }),
    ).toBeInTheDocument()

    const ownerRow = screen.getByText('Omar').closest('li')
    expect(ownerRow).not.toBeNull()
    expect(
      within(ownerRow as HTMLElement).queryByRole('button'),
    ).not.toBeInTheDocument()
    const selfRow = screen.getByText('Ana (you)').closest('li')
    expect(selfRow).not.toBeNull()
    expect(
      within(selfRow as HTMLElement).queryByRole('button'),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Make Cara an admin' }))

    expect(
      await screen.findByRole('button', { name: 'Make Cara a member' }),
    ).toBeInTheDocument()
    const roleCall = fetchMock.mock.calls.find(
      ([url, init]) =>
        url === '/api/groups/group-1/members/user-3' &&
        init?.method === 'PATCH',
    )
    expect(jsonBody(roleCall?.[1])).toEqual({ role: 'admin' })

    await user.click(screen.getByRole('button', { name: 'Remove Ben' }))
    expect(screen.getByText(/Remove Ben from the group\?/)).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Confirm removing Ben' }),
    )

    await waitFor(() => {
      expect(screen.queryByText('Ben')).not.toBeInTheDocument()
    })
  })

  it('does not render admin actions for plain members', async () => {
    const members: GroupMember[] = [
      {
        user_id: 'user-9',
        name: 'Owner',
        avatar: null,
        role: 'owner',
        joined_at: '2026-12-20T10:00:00Z',
      },
      {
        user_id: 'user-1',
        name: 'Ana',
        avatar: null,
        role: 'member',
        joined_at: '2026-12-20T10:01:00Z',
      },
      {
        user_id: 'user-3',
        name: 'Cara',
        avatar: null,
        role: 'member',
        joined_at: '2026-12-20T10:02:00Z',
      },
    ]

    mockFetch((url) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/groups/group-1') {
        return json(groupDetail({ role: 'member' }))
      }
      if (url === '/api/groups/group-1/members') return json({ members })
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/groups/group-1/members')

    expect(
      await screen.findByRole('heading', { name: 'Members' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Cara')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Make .* an? (admin|member)/ }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Remove / }),
    ).not.toBeInTheDocument()
  })
})

describe('group settings', () => {
  it('redirects plain members back to the group', async () => {
    mockFetch((url) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/groups/group-1') {
        return json(groupDetail({ role: 'member' }))
      }
      if (url === '/api/groups/group-1/members') {
        return json({ members: ownerMembers() })
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/groups/group-1/settings')

    expect(
      await screen.findByRole('heading', { name: 'Demo Group' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Group settings' }),
    ).not.toBeInTheDocument()
  })

  it('saves settings and manages the invite link', async () => {
    const user = userEvent.setup()
    const settings = {
      ...defaultSettings,
      sports: {
        foosball: { ...defaultSettings.sports.foosball },
        table_tennis: { ...defaultSettings.sports.table_tennis },
      },
    }
    let current = groupDetail({
      role: 'owner',
      settings,
      invite: null,
    })
    let patchBody: unknown = null
    let regenerateBody: unknown = null

    mockFetch(async (url, init) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/groups/group-1' && init?.method === 'PATCH') {
        patchBody = jsonBody(init)
        current = groupDetail({
          ...current,
          settings: (patchBody as { settings: GroupDetail['settings'] })
            .settings,
        })
        return json(current)
      }
      if (url === '/api/groups/group-1') return json(current)
      if (url === '/api/groups/group-1/members') {
        return json({ members: ownerMembers() })
      }
      if (url === '/api/groups/group-1/invites' && init?.method === 'POST') {
        const body = jsonBody(init) as { regenerate?: boolean }
        regenerateBody = body
        const token = body.regenerate ? 'inv-2' : 'inv-1'
        current = { ...current, invite: { active: true, token } }
        return json({ token })
      }
      if (url === '/api/groups/group-1/invites' && init?.method === 'DELETE') {
        current = { ...current, invite: null }
        return noContent()
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/groups/group-1/settings')

    expect(
      await screen.findByRole('heading', { name: 'Group settings' }),
    ).toBeInTheDocument()

    await user.click(screen.getByLabelText('Table tennis'))
    await user.click(screen.getByLabelText('Foosball best of'))
    await user.click(screen.getByRole('option', { name: '5' }))
    await user.click(screen.getByLabelText('Who can see the invite link'))
    await user.click(screen.getByRole('option', { name: 'All members' }))
    await user.click(screen.getByRole('button', { name: 'Save settings' }))

    expect(await screen.findByText('Settings saved.')).toBeInTheDocument()
    expect(patchBody).toEqual({
      name: 'Demo Group',
      description: 'Friday nights',
      settings: {
        sports: {
          foosball: { enabled: true, best_of: 5 },
          table_tennis: { enabled: false, best_of: 'any' },
        },
        match_creation: 'members',
        invite_policy: 'members',
      },
    })

    await user.click(screen.getByRole('button', { name: 'Create invite link' }))
    expect(await screen.findByLabelText('Invite link URL')).toHaveValue(
      `${window.location.origin}/join/inv-1`,
    )
    expect(regenerateBody).toEqual({ regenerate: false })

    await user.click(screen.getByRole('button', { name: 'Regenerate link' }))
    await user.click(screen.getByRole('button', { name: 'Regenerate' }))
    await waitFor(() => {
      expect(screen.getByLabelText('Invite link URL')).toHaveValue(
        `${window.location.origin}/join/inv-2`,
      )
    })
    expect(regenerateBody).toEqual({ regenerate: true })

    await user.click(screen.getByRole('button', { name: 'Disable link' }))
    await user.click(screen.getByRole('button', { name: 'Disable' }))
    expect(
      await screen.findByText('There is no active invite link.'),
    ).toBeInTheDocument()
  })

  it('saves the role-based admins-only match creation policy', async () => {
    const user = userEvent.setup()
    let patchBody: unknown = null
    const current = groupDetail({ role: 'owner' })

    mockFetch((url, init) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/groups/group-1' && init?.method === 'PATCH') {
        patchBody = jsonBody(init)
        return json(current)
      }
      if (url === '/api/groups/group-1') return json(current)
      if (url === '/api/groups/group-1/members') {
        return json({ members: ownerMembers() })
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/groups/group-1/settings')
    await screen.findByRole('heading', { name: 'Group settings' })

    await user.click(screen.getByLabelText('Who can create matches'))
    await user.click(
      screen.getByRole('option', { name: 'Admins and owners only' }),
    )
    await user.click(screen.getByRole('button', { name: 'Save settings' }))

    expect(await screen.findByText('Settings saved.')).toBeInTheDocument()
    expect(patchBody).toMatchObject({
      settings: { match_creation: 'admins' },
    })
  })

  it('blocks saving when no sport is enabled', async () => {
    const user = userEvent.setup()
    const fetchMock = mockFetch((url) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/groups/group-1') {
        return json(groupDetail({ role: 'owner' }))
      }
      if (url === '/api/groups/group-1/members') {
        return json({ members: ownerMembers() })
      }
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/groups/group-1/settings')
    await screen.findByRole('heading', { name: 'Group settings' })

    await user.click(screen.getByLabelText('Foosball'))
    await user.click(screen.getByLabelText('Table tennis'))
    await user.click(screen.getByRole('button', { name: 'Save settings' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Keep at least one sport enabled.',
    )
    expect(
      fetchMock.mock.calls.some(([, init]) => init?.method === 'PATCH'),
    ).toBe(false)
  })

  it('requires the group name to transfer ownership and delete', async () => {
    const user = userEvent.setup()
    let current = groupDetail({ role: 'owner' })
    let transferBody: unknown = null
    let deleted = false

    mockFetch((url, init) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/groups/group-1/transfer' && init?.method === 'POST') {
        transferBody = jsonBody(init)
        current = groupDetail({ ...current, role: 'admin' })
        return noContent()
      }
      if (url === '/api/groups/group-1' && init?.method === 'DELETE') {
        deleted = true
        return noContent()
      }
      if (url === '/api/groups/group-1') return json(current)
      if (url === '/api/groups/group-1/members') {
        return json({ members: ownerMembers() })
      }
      if (url === '/api/groups') return json({ groups: [] })
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/groups/group-1/settings')
    await screen.findByRole('heading', { name: 'Group settings' })

    const transferButton = screen.getByRole('button', {
      name: 'Transfer ownership',
    })
    expect(transferButton).toBeDisabled()

    await user.click(screen.getByLabelText('New owner'))
    await user.click(screen.getByRole('option', { name: 'Ben' }))
    await user.type(screen.getByLabelText(/confirm the transfer/), 'Demo')
    expect(transferButton).toBeDisabled()

    await user.type(screen.getByLabelText(/confirm the transfer/), ' Group')
    await user.click(transferButton)

    expect(
      await screen.findByText(
        'Ownership transferred. You are now an admin of this group.',
      ),
    ).toBeInTheDocument()
    expect(transferBody).toEqual({ user_id: 'user-2' })
    expect(
      screen.queryByRole('heading', { name: 'Ownership and deletion' }),
    ).not.toBeInTheDocument()

    // Simulate the remaining owner-only action being unavailable now.
    expect(deleted).toBe(false)
  })

  it('deletes the group only after typing its name', async () => {
    const user = userEvent.setup()

    mockFetch((url, init) => {
      if (url === '/api/me') return json(baseMe)
      if (url === '/api/groups/group-1' && init?.method === 'DELETE') {
        return noContent()
      }
      if (url === '/api/groups/group-1') {
        return json(groupDetail({ role: 'owner' }))
      }
      if (url === '/api/groups/group-1/members') {
        return json({ members: ownerMembers() })
      }
      if (url === '/api/groups') return json({ groups: [] })
      throw new Error(`unexpected request: ${url}`)
    })

    renderAt('/groups/group-1/settings')
    await screen.findByRole('heading', { name: 'Group settings' })

    const deleteButton = screen.getByRole('button', { name: 'Delete group' })
    expect(deleteButton).toBeDisabled()

    await user.type(screen.getByLabelText(/confirm deletion/), 'Demo Group')
    expect(deleteButton).toBeEnabled()
    await user.click(deleteButton)

    expect(
      await screen.findByRole('heading', { name: 'Your groups' }),
    ).toBeInTheDocument()
  })
})
