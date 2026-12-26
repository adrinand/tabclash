import { apiRequest } from './client'
import type { Leaderboard, MatchFormat, Rivalries, Sport } from './types'

interface EngagementParams {
  groupID: string
  sport: Sport
  format: MatchFormat
}

function engagementQuery(sport: Sport, format: MatchFormat): string {
  const query = new URLSearchParams({ sport, format })
  return query.toString()
}

export async function getLeaderboard({
  groupID,
  sport,
  format,
}: EngagementParams): Promise<Leaderboard> {
  return (await apiRequest(
    `/api/groups/${encodeURIComponent(groupID)}/leaderboards?${engagementQuery(sport, format)}`,
  )) as Leaderboard
}

export async function getRivalries({
  groupID,
  sport,
  format,
}: EngagementParams): Promise<Rivalries> {
  return (await apiRequest(
    `/api/groups/${encodeURIComponent(groupID)}/rivalries?${engagementQuery(sport, format)}`,
  )) as Rivalries
}
