import { useCallback, useEffect, useRef, useState } from 'react'
import {
  openMatchStream,
  type MatchStreamHandle,
  type MatchStreamStatus,
  type StreamProbeResult,
} from '../api/stream'
import type { MatchSnapshot } from '../api/types'

export interface UseMatchStreamOptions {
  onSnapshot: (snapshot: MatchSnapshot) => void
  probe: () => Promise<StreamProbeResult>
}

export interface MatchStreamState {
  status: MatchStreamStatus | null
  retry: () => void
}

export function useMatchStream(
  path: string | null,
  options: UseMatchStreamOptions,
): MatchStreamState {
  const [statusState, setStatusState] = useState<{
    path: string
    status: MatchStreamStatus | null
  }>({ path: '', status: null })
  const handleRef = useRef<MatchStreamHandle | null>(null)
  const optionsRef = useRef(options)

  useEffect(() => {
    optionsRef.current = options
  }, [options])

  useEffect(() => {
    if (!path) {
      return
    }

    let cancelled = false
    const handle = openMatchStream(path, {
      onSnapshot: (snapshot) => optionsRef.current.onSnapshot(snapshot),
      onStatus: (next) => {
        if (!cancelled) {
          setStatusState({ path, status: next })
        }
      },
      probe: () => optionsRef.current.probe(),
    })
    handleRef.current = handle

    return () => {
      cancelled = true
      handle.close()
      if (handleRef.current === handle) {
        handleRef.current = null
      }
    }
  }, [path])

  const retry = useCallback(() => {
    handleRef.current?.retry()
  }, [])

  return {
    status: path && statusState.path === path ? statusState.status : null,
    retry,
  }
}
