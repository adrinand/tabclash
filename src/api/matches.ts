import { apiRequest } from './client'
import type {
  DisputeResponse,
  MatchDetail,
  MatchFormat,
  MatchPage,
  MatchResultResponse,
  MatchScore,
  MatchSide,
  MatchState,
  Sport,
} from './types'

const jsonHeaders = { 'Content-Type': 'application/json' }

export interface CreateMatchInput {
  sport: Sport
  format: MatchFormat
  best_of: number
  friendly?: boolean
}

export interface MatchListParams {
  limit?: number
  cursor?: string
  sport?: Sport
  format?: MatchFormat
  state?: MatchState
  player?: string
}

export interface SubmitResultInput {
  final: number[]
  games?: number[][]
}

export interface EditMatchInput {
  score?: MatchScore
  state?: 'pending' | 'valid' | 'voided'
}

function matchListQuery(params: MatchListParams): string {
  const query = new URLSearchParams()

  if (params.limit !== undefined) {
    query.set('limit', String(params.limit))
  }

  if (params.cursor) {
    query.set('cursor', params.cursor)
  }

  if (params.sport) {
    query.set('sport', params.sport)
  }

  if (params.format) {
    query.set('format', params.format)
  }

  if (params.state) {
    query.set('state', params.state)
  }

  if (params.player) {
    query.set('player', params.player)
  }

  const raw = query.toString()
  return raw ? `?${raw}` : ''
}

export async function createGroupMatch(
  groupID: string,
  input: CreateMatchInput,
): Promise<MatchDetail> {
  return (await apiRequest(
    `/api/groups/${encodeURIComponent(groupID)}/matches`,
    {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify(input),
    },
  )) as MatchDetail
}

export async function listGroupMatches(
  groupID: string,
  params: MatchListParams = {},
): Promise<MatchPage> {
  const data = (await apiRequest(
    `/api/groups/${encodeURIComponent(groupID)}/matches${matchListQuery(params)}`,
  )) as Partial<MatchPage>

  return {
    matches: data.matches ?? [],
    next_cursor: data.next_cursor ?? null,
  }
}

export async function listMyMatches(
  params: Pick<MatchListParams, 'limit' | 'cursor'> = {},
): Promise<MatchPage> {
  const query = new URLSearchParams()

  if (params.limit !== undefined) {
    query.set('limit', String(params.limit))
  }

  if (params.cursor) {
    query.set('cursor', params.cursor)
  }

  const raw = query.toString()
  const data = (await apiRequest(
    `/api/me/matches${raw ? `?${raw}` : ''}`,
  )) as Partial<MatchPage>

  return {
    matches: data.matches ?? [],
    next_cursor: data.next_cursor ?? null,
  }
}

export async function getMatch(matchID: string): Promise<MatchDetail> {
  return (await apiRequest(
    `/api/matches/${encodeURIComponent(matchID)}`,
  )) as MatchDetail
}

export function matchStreamPath(matchID: string): string {
  return `/api/matches/${encodeURIComponent(matchID)}/stream`
}

export async function joinMatch(
  matchID: string,
  side: MatchSide,
): Promise<MatchDetail> {
  return (await apiRequest(`/api/matches/${encodeURIComponent(matchID)}/join`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({ side }),
  })) as MatchDetail
}

export async function submitMatchResult(
  matchID: string,
  input: SubmitResultInput,
): Promise<MatchResultResponse> {
  return (await apiRequest(
    `/api/matches/${encodeURIComponent(matchID)}/result`,
    {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify(input),
    },
  )) as MatchResultResponse
}

export async function confirmMatch(
  matchID: string,
): Promise<MatchResultResponse> {
  return (await apiRequest(
    `/api/matches/${encodeURIComponent(matchID)}/confirm`,
    { method: 'POST', headers: jsonHeaders },
  )) as MatchResultResponse
}

export async function disputeMatch(
  matchID: string,
  reason = '',
): Promise<DisputeResponse> {
  const trimmed = reason.trim()
  return (await apiRequest(
    `/api/matches/${encodeURIComponent(matchID)}/dispute`,
    {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify(trimmed ? { reason: trimmed } : {}),
    },
  )) as DisputeResponse
}

export async function resolveMatch(
  matchID: string,
  resolution: 'valid' | 'voided',
): Promise<MatchResultResponse> {
  return (await apiRequest(
    `/api/matches/${encodeURIComponent(matchID)}/resolve`,
    {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify({ resolution }),
    },
  )) as MatchResultResponse
}

export async function editMatch(
  matchID: string,
  input: EditMatchInput,
): Promise<MatchDetail> {
  return (await apiRequest(`/api/matches/${encodeURIComponent(matchID)}`, {
    method: 'PATCH',
    headers: jsonHeaders,
    body: JSON.stringify(input),
  })) as MatchDetail
}
