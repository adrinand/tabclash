export class ApiError extends Error {
  readonly code: string
  readonly status: number

  constructor(code: string, message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

interface ErrorEnvelope {
  error?: {
    code?: unknown
    message?: unknown
  }
}

async function toApiError(response: Response): Promise<ApiError> {
  try {
    const body = (await response.json()) as ErrorEnvelope
    const code = body.error?.code
    const message = body.error?.message

    if (typeof code === 'string' && typeof message === 'string') {
      return new ApiError(code, message, response.status)
    }
  } catch {
    // Body was not JSON; fall through to the generic error.
  }

  return new ApiError(
    `http_${response.status}`,
    response.statusText || 'Request failed',
    response.status,
  )
}

function assertRelativeApiPath(path: string): void {
  if (!path.startsWith('/api/') || path.startsWith('//')) {
    throw new TypeError(
      `apiRequest only accepts relative /api/ paths, got "${path}"`,
    )
  }
}

export interface ApiResponse {
  status: number
  body: unknown
}

export async function apiRequestDetailed(
  path: string,
  init: RequestInit = {},
): Promise<ApiResponse> {
  assertRelativeApiPath(path)

  const headers = new Headers(init.headers)

  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json')
  }

  const response = await fetch(path, {
    ...init,
    credentials: 'include',
    headers,
  })

  if (!response.ok) {
    throw await toApiError(response)
  }

  if (response.status === 204) {
    return { status: response.status, body: null }
  }

  const text = await response.text()

  if (!text) {
    return { status: response.status, body: null }
  }

  try {
    return { status: response.status, body: JSON.parse(text) as unknown }
  } catch {
    throw new ApiError(
      'invalid_response',
      'API returned a non-JSON body',
      response.status,
    )
  }
}

export async function apiRequest(
  path: string,
  init: RequestInit = {},
): Promise<unknown> {
  const { body } = await apiRequestDetailed(path, init)
  return body
}
