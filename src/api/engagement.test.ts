import { afterEach, describe, expect, it, vi } from 'vitest'
import { getStreak, resetStreakRequest } from './engagement'

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

afterEach(() => {
  resetStreakRequest()
  vi.unstubAllGlobals()
})

describe('getStreak', () => {
  it('shares a single request while a streak load is in flight', async () => {
    const pending = deferred<Response>()
    const fetchMock = vi.fn<typeof fetch>().mockReturnValue(pending.promise)
    vi.stubGlobal('fetch', fetchMock)

    const first = getStreak()
    const second = getStreak()
    expect(fetchMock).toHaveBeenCalledTimes(1)

    pending.resolve(
      jsonResponse({ week_start: '2026-12-21', current_streak: 3 }),
    )
    await expect(first).resolves.toMatchObject({ current_streak: 3 })
    await expect(second).resolves.toMatchObject({ current_streak: 3 })
  })

  it('does not cache the streak once the request has settled', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ current_streak: 3 }))
      .mockResolvedValueOnce(jsonResponse({ current_streak: 4 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(getStreak()).resolves.toMatchObject({ current_streak: 3 })
    await expect(getStreak()).resolves.toMatchObject({ current_streak: 4 })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('clears the shared request after a failure so callers can retry', async () => {
    const failed = deferred<Response>()
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockReturnValueOnce(failed.promise)
      .mockResolvedValueOnce(jsonResponse({ current_streak: 2 }))
    vi.stubGlobal('fetch', fetchMock)

    const first = getStreak()
    const second = getStreak()
    expect(fetchMock).toHaveBeenCalledTimes(1)

    failed.reject(new Error('network down'))
    await expect(first).rejects.toThrow('network down')
    await expect(second).rejects.toThrow('network down')

    await expect(getStreak()).resolves.toMatchObject({ current_streak: 2 })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('drops the shared request on session reset so another user never joins it', async () => {
    const first = deferred<Response>()
    const second = deferred<Response>()
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)
    vi.stubGlobal('fetch', fetchMock)

    const firstSession = getStreak()
    resetStreakRequest()
    const secondSession = getStreak()
    expect(fetchMock).toHaveBeenCalledTimes(2)

    second.resolve(jsonResponse({ current_streak: 4 }))
    await expect(secondSession).resolves.toMatchObject({ current_streak: 4 })

    first.resolve(jsonResponse({ current_streak: 3 }))
    await expect(firstSession).resolves.toMatchObject({ current_streak: 3 })
  })
})
