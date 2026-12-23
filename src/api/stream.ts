import type {
  CompactEvent,
  CompactMatch,
  CompactParticipant,
  MatchScore,
  MatchSide,
  MatchSnapshot,
  MatchState,
} from './types'

const MATCH_STATES = new Set<MatchState>([
  'open',
  'expired',
  'pending',
  'valid',
  'disputed',
  'voided',
])

const LIVE_STATES = new Set<MatchState>(['open', 'pending', 'disputed'])

export function isLiveMatchState(state: MatchState): boolean {
  return LIVE_STATES.has(state)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseSide(value: unknown): MatchSide | null {
  return value === 'A' || value === 'B' ? value : null
}

function parseScore(value: unknown): MatchScore | null | undefined {
  if (value === null) return null
  if (!isRecord(value) || !Array.isArray(value.final)) return undefined
  const final = value.final
  if (!final.every((item) => typeof item === 'number')) return undefined
  if (value.games === undefined) return { final: final as number[] }
  if (
    !Array.isArray(value.games) ||
    !value.games.every(
      (game) =>
        Array.isArray(game) && game.every((item) => typeof item === 'number'),
    )
  ) {
    return undefined
  }
  return { final: final as number[], games: value.games as number[][] }
}

function parseCompactMatch(value: unknown): CompactMatch | null | undefined {
  if (value === null) return null
  if (!isRecord(value)) return undefined

  const score = parseScore(value.score)
  if (score === undefined) return undefined

  const submittedBy = value.submitted_by
  if (submittedBy !== null && typeof submittedBy !== 'string') return undefined

  const submittedAt = value.submitted_at
  if (submittedAt !== null && typeof submittedAt !== 'string') return undefined

  if (!Array.isArray(value.participants) || !Array.isArray(value.open_slots)) {
    return undefined
  }

  const participants: CompactParticipant[] = []
  for (const raw of value.participants) {
    if (
      !isRecord(raw) ||
      typeof raw.user_id !== 'string' ||
      typeof raw.name !== 'string'
    ) {
      return undefined
    }
    const side = parseSide(raw.side)
    if (!side) return undefined
    participants.push({ user_id: raw.user_id, name: raw.name, side })
  }

  const openSlots: MatchSide[] = []
  for (const raw of value.open_slots) {
    const side = parseSide(raw)
    if (!side) return undefined
    openSlots.push(side)
  }

  if (typeof value.has_open_dispute !== 'boolean') return undefined
  if (!Array.isArray(value.events)) return undefined

  const events: CompactEvent[] = []
  for (const raw of value.events) {
    if (
      !isRecord(raw) ||
      typeof raw.id !== 'string' ||
      typeof raw.type !== 'string' ||
      typeof raw.created_at !== 'string'
    ) {
      return undefined
    }
    const actorID = raw.actor_id
    if (actorID !== null && typeof actorID !== 'string') return undefined
    events.push({
      id: raw.id,
      type: raw.type,
      actor_id: actorID,
      created_at: raw.created_at,
    })
  }

  return {
    score,
    submitted_by: submittedBy,
    submitted_at: submittedAt,
    participants,
    open_slots: openSlots,
    has_open_dispute: value.has_open_dispute,
    events,
  }
}

export function parseMatchSnapshot(raw: string): MatchSnapshot | null {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed)) return null
    if (typeof parsed.match_id !== 'string') return null
    if (typeof parsed.state !== 'string') return null
    if (!MATCH_STATES.has(parsed.state as MatchState)) return null
    if (
      typeof parsed.revision !== 'number' ||
      !Number.isFinite(parsed.revision)
    ) {
      return null
    }

    const match = parseCompactMatch(parsed.match)
    if (match === undefined) return null

    return {
      match_id: parsed.match_id,
      state: parsed.state as MatchState,
      revision: parsed.revision,
      match,
    }
  } catch {
    return null
  }
}

export type MatchStreamStatus = 'connected' | 'reconnecting' | 'paused'

export type StreamProbeResult = 'reconnect' | 'stop' | 'paused'

export interface MatchStreamOptions {
  onSnapshot: (snapshot: MatchSnapshot) => void
  onStatus: (status: MatchStreamStatus) => void
  probe: () => Promise<StreamProbeResult>
}

export interface MatchStreamHandle {
  close(): void
  retry(): void
}

export function openMatchStream(
  path: string,
  options: MatchStreamOptions,
): MatchStreamHandle {
  if (!path.startsWith('/api/') || path.startsWith('//')) {
    throw new TypeError(
      `openMatchStream only accepts relative /api/ paths, got "${path}"`,
    )
  }

  if (typeof EventSource === 'undefined') {
    return { close() {}, retry() {} }
  }

  let closed = false
  let terminal = false
  let probing = false
  let attempts = 0
  let source: EventSource | null = null
  let timer: ReturnType<typeof setTimeout> | null = null

  function clearTimer() {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
  }

  function closeSource() {
    if (!source) return
    source.onopen = null
    source.onerror = null
    source.close()
    source = null
  }

  function stopForTerminal() {
    terminal = true
    clearTimer()
    closeSource()
  }

  function scheduleReconnect() {
    if (closed || terminal) return
    const base = Math.min(1000 * 2 ** attempts, 8000)
    attempts += 1
    const delay = base + Math.floor(Math.random() * 500)
    timer = setTimeout(() => {
      timer = null
      connect()
    }, delay)
  }

  async function runProbe() {
    if (closed || terminal || probing) return
    probing = true
    try {
      const result = await options.probe()
      if (closed || terminal) return
      if (result === 'reconnect') {
        scheduleReconnect()
      } else if (result === 'paused') {
        options.onStatus('paused')
      }
    } catch {
      if (!closed && !terminal) {
        options.onStatus('paused')
      }
    } finally {
      probing = false
    }
  }

  function connect() {
    if (closed || terminal) return
    clearTimer()
    closeSource()

    const next = new EventSource(path, { withCredentials: true })
    source = next

    next.onopen = () => {
      if (closed || terminal || source !== next) return
      attempts = 0
      options.onStatus('connected')
    }

    next.onerror = () => {
      if (closed || terminal || source !== next) return
      closeSource()
      options.onStatus('reconnecting')
      void runProbe()
    }

    next.addEventListener('match_updated', (event) => {
      if (closed || terminal) return
      const raw = (event as MessageEvent<unknown>).data
      if (typeof raw !== 'string') return
      const snapshot = parseMatchSnapshot(raw)
      if (!snapshot) return

      options.onSnapshot(snapshot)

      if (!isLiveMatchState(snapshot.state)) {
        stopForTerminal()
      }
    })
  }

  connect()

  return {
    close() {
      closed = true
      clearTimer()
      closeSource()
    },
    retry() {
      if (closed || terminal) return
      clearTimer()
      closeSource()
      attempts = 0
      options.onStatus('reconnecting')
      void runProbe()
    },
  }
}
