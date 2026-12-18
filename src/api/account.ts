import { apiRequest } from './client'
import type { Me } from './types'

export async function getMe(): Promise<Me> {
  return (await apiRequest('/api/me')) as Me
}

export async function setLeaderboardOptIn(optIn: boolean): Promise<Me> {
  return (await apiRequest('/api/me/leaderboard-optin', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ leaderboard_opt_in: optIn }),
  })) as Me
}

export async function deleteAccount(): Promise<void> {
  await apiRequest('/api/me', { method: 'DELETE' })
}

export async function logout(): Promise<void> {
  await apiRequest('/api/auth/logout', { method: 'POST' })
}
