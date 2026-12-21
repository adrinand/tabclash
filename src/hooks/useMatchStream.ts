import { useEffect, useRef } from 'react'
import { openMatchStream } from '../api/stream'
import type { MatchUpdate } from '../api/types'

export function useMatchStream(
  path: string | null,
  onRefresh: (update?: MatchUpdate) => void,
): void {
  const refreshRef = useRef(onRefresh)

  useEffect(() => {
    refreshRef.current = onRefresh
  }, [onRefresh])

  useEffect(() => {
    if (!path) {
      return
    }

    return openMatchStream(
      path,
      () => refreshRef.current(),
      (update) => refreshRef.current(update),
      () => refreshRef.current(),
    )
  }, [path])
}
