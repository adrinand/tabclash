import { apiRequest } from './client'
import type { Me } from './types'

export async function getMe(): Promise<Me> {
  return (await apiRequest('/api/me')) as Me
}

export async function logout(): Promise<void> {
  await apiRequest('/api/auth/logout', { method: 'POST' })
}
