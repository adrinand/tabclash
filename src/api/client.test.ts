import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiRequest } from './client'

function mockFetch(response: Response) {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('apiRequest', () => {
  it('sends credentials and returns the parsed JSON body', async () => {
    const fetchMock = mockFetch(
      new Response(JSON.stringify({ status: 'ok' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    await expect(apiRequest('/api/health')).resolves.toEqual({ status: 'ok' })
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/health',
      expect.objectContaining({ credentials: 'include' }),
    )
  })

  it('rejects non-relative paths so credentials never leave the origin', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      apiRequest('https://evil.example/api/health'),
    ).rejects.toBeInstanceOf(TypeError)
    await expect(apiRequest('/other')).rejects.toBeInstanceOf(TypeError)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('preserves caller headers passed as a Headers instance', async () => {
    const fetchMock = mockFetch(
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    )

    await apiRequest('/api/matches', {
      method: 'POST',
      body: '{}',
      headers: new Headers({ 'Content-Type': 'application/json' }),
    })

    const sentHeaders = fetchMock.mock.calls[0]?.[1]?.headers as Headers
    expect(sentHeaders.get('Content-Type')).toBe('application/json')
    expect(sentHeaders.get('Accept')).toBe('application/json')
  })

  it('throws an ApiError carrying the contract error envelope', async () => {
    mockFetch(
      new Response(
        JSON.stringify({
          error: { code: 'not_found', message: 'Group not found' },
        }),
        {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        },
      ),
    )

    const rejection = apiRequest('/api/groups/missing')

    await expect(rejection).rejects.toBeInstanceOf(ApiError)
    await expect(rejection).rejects.toMatchObject({
      code: 'not_found',
      message: 'Group not found',
      status: 404,
    })
  })
})
