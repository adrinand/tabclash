import { apiRequest } from './client'
import type { GroupSummary } from './types'

export async function listGroups(): Promise<GroupSummary[]> {
  const data = (await apiRequest('/api/groups')) as {
    groups?: GroupSummary[]
  }

  return data.groups ?? []
}
