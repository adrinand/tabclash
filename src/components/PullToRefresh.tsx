import { useEffect, useRef, useState, type ReactNode } from 'react'

const MAX_PULL = 88
const THRESHOLD = 56

interface PullToRefreshProps {
  onRefresh: () => Promise<void> | void
  disabled?: boolean
  children: ReactNode
}

export function PullToRefresh({
  onRefresh,
  disabled = false,
  children,
}: PullToRefreshProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [pull, setPull] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const pullRef = useRef(0)
  const refreshingRef = useRef(false)
  const disabledRef = useRef(disabled)
  const onRefreshRef = useRef(onRefresh)
  const mountedRef = useRef(true)

  useEffect(() => {
    disabledRef.current = disabled
  }, [disabled])

  useEffect(() => {
    onRefreshRef.current = onRefresh
  }, [onRefresh])

  function updatePull(value: number) {
    pullRef.current = value
    setPull(value)
  }

  useEffect(() => {
    mountedRef.current = true
    const element = containerRef.current
    if (!element) {
      return
    }

    let startY: number | null = null
    let pulling = false

    function onTouchStart(event: TouchEvent) {
      if (
        disabledRef.current ||
        refreshingRef.current ||
        event.touches.length !== 1
      ) {
        return
      }
      if (window.scrollY > 0 || (element?.scrollTop ?? 0) > 0) {
        return
      }
      startY = event.touches[0]?.clientY ?? null
      pulling = startY !== null
    }

    function onTouchMove(event: TouchEvent) {
      if (!pulling || startY === null) {
        return
      }
      const currentY = event.touches[0]?.clientY ?? startY
      const delta = currentY - startY
      if (delta <= 0) {
        updatePull(0)
        return
      }
      if (window.scrollY > 0) {
        pulling = false
        startY = null
        updatePull(0)
        return
      }
      event.preventDefault()
      updatePull(Math.min(delta * 0.5, MAX_PULL))
    }

    function onTouchEnd() {
      if (!pulling) {
        return
      }
      pulling = false
      startY = null

      if (
        pullRef.current >= THRESHOLD &&
        !disabledRef.current &&
        !refreshingRef.current
      ) {
        refreshingRef.current = true
        setRefreshing(true)
        updatePull(THRESHOLD)
        Promise.resolve(onRefreshRef.current())
          .catch(() => {})
          .finally(() => {
            refreshingRef.current = false
            if (mountedRef.current) {
              setRefreshing(false)
              updatePull(0)
            }
          })
        return
      }

      updatePull(0)
    }

    element.addEventListener('touchstart', onTouchStart, { passive: true })
    element.addEventListener('touchmove', onTouchMove, { passive: false })
    element.addEventListener('touchend', onTouchEnd)
    element.addEventListener('touchcancel', onTouchEnd)

    return () => {
      mountedRef.current = false
      element.removeEventListener('touchstart', onTouchStart)
      element.removeEventListener('touchmove', onTouchMove)
      element.removeEventListener('touchend', onTouchEnd)
      element.removeEventListener('touchcancel', onTouchEnd)
    }
  }, [])

  const indicatorHeight = refreshing ? 44 : Math.min(pull, MAX_PULL)

  return (
    <div ref={containerRef} style={{ overscrollBehaviorY: 'contain' }}>
      <div
        aria-hidden={indicatorHeight === 0}
        style={{ height: `${indicatorHeight}px` }}
        className={`flex items-center justify-center overflow-hidden ${
          pull > 0 && !refreshing ? '' : 'transition-[height] duration-150'
        }`}
      >
        {indicatorHeight > 0 ? (
          <span
            role={refreshing ? 'status' : undefined}
            aria-label={refreshing ? 'Refreshing' : undefined}
            className={`inline-block h-5 w-5 rounded-full border-2 border-slate-300 border-t-slate-700 ${
              refreshing || pull >= THRESHOLD ? 'animate-spin' : ''
            }`}
          />
        ) : null}
      </div>
      {children}
    </div>
  )
}
