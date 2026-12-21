import { apiRequest } from './client'
import type {
  MatchDetail,
  MatchFormat,
  MatchPage,
  MatchPreview,
  MatchResultResponse,
  MatchShareResponse,
  MatchSide,
  MatchState,
  Sport,
} from './types'

const jsonHeaders = { 'Content-Type': 'application/json' }

export interface CreateMatchInput {
  sport: Sport
  format: MatchFormat
  best_of?: number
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

export async function createGeneralMatch(
  input: CreateMatchInput,
): Promise<MatchDetail> {
  return (await apiRequest('/api/matches', {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify(input),
  })) as MatchDetail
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

export async function shareMatch(
  matchID: string,
  regenerate = false,
): Promise<MatchShareResponse> {
  return (await apiRequest(
    `/api/matches/${encodeURIComponent(matchID)}/share`,
    {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify({ regenerate }),
    },
  )) as MatchShareResponse
}

export function matchStreamPath(matchID: string): string {
  return `/api/matches/${encodeURIComponent(matchID)}/stream`
}

export function sharedMatchStreamPath(token: string): string {
  return `/api/matches/share/${encodeURIComponent(token)}/stream`
}

export async function previewSharedMatch(token: string): Promise<MatchPreview> {
  return (await apiRequest(
    `/api/matches/share/${encodeURIComponent(token)}`,
  )) as MatchPreview
}

export async function joinSharedMatch(
  token: string,
  side: MatchSide,
): Promise<MatchDetail> {
  return (await apiRequest(
    `/api/matches/share/${encodeURIComponent(token)}/join`,
    {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify({ side }),
    },
  )) as MatchDetail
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
