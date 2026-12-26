import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PullToRefresh } from './PullToRefresh'

afterEach(() => {
  cleanup()
})

describe('PullToRefresh', () => {
  it('refreshes after pulling past the threshold', async () => {
    let resolveRefresh: (() => void) | null = null
    const onRefresh = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveRefresh = resolve
        }),
    )
    const { container } = render(
      <PullToRefresh onRefresh={onRefresh}>
        <p>Content</p>
      </PullToRefresh>,
    )
    const root = container.firstChild as HTMLElement

    fireEvent.touchStart(root, { touches: [{ clientY: 0 }] })
    fireEvent.touchMove(root, { touches: [{ clientY: 150 }] })
    fireEvent.touchEnd(root)

    expect(onRefresh).toHaveBeenCalledTimes(1)
    expect(
      screen.getByRole('status', { name: 'Refreshing' }),
    ).toBeInTheDocument()

    act(() => {
      resolveRefresh?.()
    })

    await waitFor(() => {
      expect(
        screen.queryByRole('status', { name: 'Refreshing' }),
      ).not.toBeInTheDocument()
    })
  })

  it('does not refresh when the pull is too short', () => {
    const onRefresh = vi.fn()
    const { container } = render(
      <PullToRefresh onRefresh={onRefresh}>
        <p>Content</p>
      </PullToRefresh>,
    )
    const root = container.firstChild as HTMLElement

    fireEvent.touchStart(root, { touches: [{ clientY: 0 }] })
    fireEvent.touchMove(root, { touches: [{ clientY: 40 }] })
    fireEvent.touchEnd(root)

    expect(onRefresh).not.toHaveBeenCalled()
  })
})
