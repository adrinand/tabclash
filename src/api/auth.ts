import { ApiError, apiRequest, apiRequestDetailed } from './client'
import type { AuthProvider } from './types'

export function isAuthProvider(
  value: string | undefined,
): value is AuthProvider {
  return value === 'google' || value === 'slack'
}

export function startUrl(provider: AuthProvider): string {
  return `/api/auth/${provider}/start`
}

export type CallbackResult =
  | { status: 'authenticated' }
  | { status: 'merge_required'; mergeToken: string; email: string }

interface MergeResponse {
  merge_token?: unknown
  email?: unknown
}

export async function completeSignIn(
  provider: AuthProvider,
  code: string,
  state: string,
): Promise<CallbackResult> {
  const query = new URLSearchParams({ code, state })
  const { status, body } = await apiRequestDetailed(
    `/api/auth/${provider}/callback?${query.toString()}`,
  )

  if (status === 202) {
    const merge = (body ?? {}) as MergeResponse

    if (
      typeof merge.merge_token === 'string' &&
      typeof merge.email === 'string'
    ) {
      return {
        status: 'merge_required',
        mergeToken: merge.merge_token,
        email: merge.email,
      }
    }

    throw new ApiError(
      'invalid_response',
      'Could not start account merge. Try signing in again.',
      status,
    )
  }

  return { status: 'authenticated' }
}

const jsonPost = {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
}

export async function confirmMerge(mergeToken: string): Promise<void> {
  await apiRequest('/api/auth/merge/confirm', {
    ...jsonPost,
    body: JSON.stringify({ merge_token: mergeToken }),
  })
}

export async function declineMerge(mergeToken: string): Promise<void> {
  await apiRequest('/api/auth/merge/decline', {
    ...jsonPost,
    body: JSON.stringify({ merge_token: mergeToken }),
  })
}
