import { apiRequest } from './client'
import type {
  AchievementsResponse,
  AppNotification,
  Profile,
  Recap,
  Streak,
  XPProgress,
} from './types'

const jsonHeaders = { 'Content-Type': 'application/json' }

export async function getXP(): Promise<XPProgress> {
  return (await apiRequest('/api/me/xp')) as XPProgress
}

export async function getAchievements(): Promise<AchievementsResponse> {
  return (await apiRequest('/api/me/achievements')) as AchievementsResponse
}

export async function getStreak(): Promise<Streak> {
  return (await apiRequest('/api/me/streak')) as Streak
}

export async function getRecap(week?: string): Promise<Recap> {
  const query = week ? `?week=${encodeURIComponent(week)}` : ''
  return (await apiRequest(`/api/me/recap${query}`)) as Recap
}

export async function getProfile(userID: string): Promise<Profile> {
  return (await apiRequest(
    `/api/users/${encodeURIComponent(userID)}/profile`,
  )) as Profile
}

export async function listNotifications(
  limit = 100,
): Promise<AppNotification[]> {
  const data = (await apiRequest(
    `/api/notifications?limit=${encodeURIComponent(String(limit))}`,
  )) as { notifications?: AppNotification[] }

  return data.notifications ?? []
}

export async function markNotificationRead(id: string): Promise<void> {
  await apiRequest(`/api/notifications/${encodeURIComponent(id)}/read`, {
    method: 'POST',
    headers: jsonHeaders,
  })
}
