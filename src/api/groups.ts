import { apiRequest } from './client'
import type {
  Group,
  GroupDetail,
  GroupMember,
  GroupRole,
  GroupSettings,
  GroupSummary,
} from './types'

const jsonHeaders = { 'Content-Type': 'application/json' }

export interface GroupUpdate {
  name?: string
  description?: string
  settings?: Partial<GroupSettings>
}

export async function listGroups(): Promise<GroupSummary[]> {
  const data = (await apiRequest('/api/groups')) as {
    groups?: GroupSummary[]
  }

  return data.groups ?? []
}

export async function createGroup(input: {
  name: string
  description: string
}): Promise<Group> {
  return (await apiRequest('/api/groups', {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify(input),
  })) as Group
}

export async function getGroup(groupID: string): Promise<GroupDetail> {
  return (await apiRequest(
    `/api/groups/${encodeURIComponent(groupID)}`,
  )) as GroupDetail
}

export async function updateGroup(
  groupID: string,
  update: GroupUpdate,
): Promise<Group> {
  return (await apiRequest(`/api/groups/${encodeURIComponent(groupID)}`, {
    method: 'PATCH',
    headers: jsonHeaders,
    body: JSON.stringify(update),
  })) as Group
}

export async function deleteGroup(groupID: string): Promise<void> {
  await apiRequest(`/api/groups/${encodeURIComponent(groupID)}`, {
    method: 'DELETE',
  })
}

export async function listMembers(groupID: string): Promise<GroupMember[]> {
  const data = (await apiRequest(
    `/api/groups/${encodeURIComponent(groupID)}/members`,
  )) as { members?: GroupMember[] }

  return data.members ?? []
}

export async function updateMemberRole(
  groupID: string,
  userID: string,
  role: Extract<GroupRole, 'admin' | 'member'>,
): Promise<void> {
  await apiRequest(
    `/api/groups/${encodeURIComponent(groupID)}/members/${encodeURIComponent(userID)}`,
    {
      method: 'PATCH',
      headers: jsonHeaders,
      body: JSON.stringify({ role }),
    },
  )
}

export async function removeMember(
  groupID: string,
  userID: string,
): Promise<void> {
  await apiRequest(
    `/api/groups/${encodeURIComponent(groupID)}/members/${encodeURIComponent(userID)}`,
    { method: 'DELETE' },
  )
}

export async function transferOwnership(
  groupID: string,
  userID: string,
): Promise<void> {
  await apiRequest(`/api/groups/${encodeURIComponent(groupID)}/transfer`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({ user_id: userID }),
  })
}

export async function createInvite(
  groupID: string,
  regenerate = false,
): Promise<string> {
  const data = (await apiRequest(
    `/api/groups/${encodeURIComponent(groupID)}/invites`,
    {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify({ regenerate }),
    },
  )) as { token?: string }

  if (typeof data.token !== 'string') {
    throw new Error('The API did not return an invite token.')
  }

  return data.token
}

export async function disableInvite(groupID: string): Promise<void> {
  await apiRequest(`/api/groups/${encodeURIComponent(groupID)}/invites`, {
    method: 'DELETE',
  })
}

export async function joinGroup(token: string): Promise<Group> {
  return (await apiRequest(`/api/invites/${encodeURIComponent(token)}/join`, {
    method: 'POST',
    headers: jsonHeaders,
  })) as Group
}
