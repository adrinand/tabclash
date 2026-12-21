import type { MatchState, MatchUpdate, MatchUpdateStatus } from './types'

const MATCH_STATES = new Set<MatchState>([
  'open',
  'expired',
  'pending',
  'valid',
  'disputed',
  'voided',
])

export function parseMatchUpdate(raw: string): MatchUpdate | null {
  try {
    const parsed = JSON.parse(raw) as {
      match_id?: unknown
      state?: unknown
      status?: unknown
    }

    if (
      typeof parsed.match_id !== 'string' ||
      typeof parsed.state !== 'string' ||
      !MATCH_STATES.has(parsed.state as MatchState)
    ) {
      return null
    }

    if (parsed.status !== undefined && parsed.status !== 'score_submitted') {
      return null
    }

    return {
      match_id: parsed.match_id,
      state: parsed.state as MatchState,
      ...(parsed.status === 'score_submitted'
        ? { status: parsed.status as MatchUpdateStatus }
        : {}),
    }
  } catch {
    return null
  }
}

export function openMatchStream(
  path: string,
  onOpen: () => void,
  onUpdate: (update: MatchUpdate) => void,
  onError: () => void,
): () => void {
  if (!path.startsWith('/api/') || path.startsWith('//')) {
    throw new TypeError(
      `openMatchStream only accepts relative /api/ paths, got "${path}"`,
    )
  }

  if (typeof EventSource === 'undefined') {
    return () => {}
  }

  const source = new EventSource(path, { withCredentials: true })
  let closed = false

  function close() {
    if (closed) {
      return
    }
    closed = true
    source.onopen = null
    source.onerror = null
    source.close()
  }

  source.onopen = () => {
    onOpen()
  }

  source.onerror = () => {
    // EventSource automatically reconnects on transient failures. Once it is
    // terminally closed (for example a 401/404/409 after a timeout, result
    // submission or token rotation), refetch the REST state so the page
    // reflects the real status.
    if (source.readyState === 2) {
      close()
      onError()
    }
  }

  source.addEventListener('match_updated', (event) => {
    const raw = (event as MessageEvent<unknown>).data

    if (typeof raw !== 'string') {
      return
    }

    const update = parseMatchUpdate(raw)

    if (!update) {
      return
    }

    if (update.status === 'score_submitted') {
      // Score submission is the terminal lobby event; never reconnect.
      close()
    }

    onUpdate(update)
  })

  return close
}
