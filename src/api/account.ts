import { apiRequest } from './client'
import type { Me } from './types'

const jsonHeaders = { 'Content-Type': 'application/json' }

export async function getMe(): Promise<Me> {
  return (await apiRequest('/api/me')) as Me
}

export async function setTimezone(timezone: string): Promise<Me> {
  return (await apiRequest('/api/me/timezone', {
    method: 'PUT',
    headers: jsonHeaders,
    body: JSON.stringify({ timezone }),
  })) as Me
}

export async function deleteAccount(): Promise<void> {
  await apiRequest('/api/me', { method: 'DELETE' })
}

export async function logout(): Promise<void> {
  await apiRequest('/api/auth/logout', {
    method: 'POST',
    headers: jsonHeaders,
  })
}

export async function logoutAll(): Promise<void> {
  await apiRequest('/api/auth/logout-all', {
    method: 'POST',
    headers: jsonHeaders,
  })
}
