import { afterEach, describe, expect, it } from 'vitest'
import {
  clearRedirect,
  consumeRedirect,
  consumeRedirectTarget,
  rememberRedirect,
  safeRedirectTarget,
} from './redirect'

afterEach(() => {
  sessionStorage.clear()
})

describe('safeRedirectTarget', () => {
  it('keeps safe same-origin app paths', () => {
    expect(safeRedirectTarget('/join/tok-1')).toBe('/join/tok-1')
    expect(safeRedirectTarget('/groups/group-1?tab=members#top')).toBe(
      '/groups/group-1?tab=members#top',
    )
    expect(safeRedirectTarget('/')).toBe('/')
  })

  it.each([
    undefined,
    '',
    'https://evil.example/join/tok',
    '//evil.example/join/tok',
    '/.//evil.example',
    '/%2e//evil.example',
    '/Auth/..//evil.example',
    '/\\evil.example',
    '/signin',
    '/SIGNIN?from=/join/tok',
    '/auth/callback/google',
    '/Auth/merge',
    '/join/%0a/evil',
  ])('rejects %s', (input) => {
    expect(safeRedirectTarget(input)).toBe('/')
  })
})

describe('remembered redirects', () => {
  it('consumes a remembered invite path once', () => {
    rememberRedirect('/join/tok-1')
    expect(consumeRedirect()).toBe('/join/tok-1')
    expect(consumeRedirect()).toBeNull()
  })

  it('ignores and clears a remembered non-invite path', () => {
    sessionStorage.setItem('tabclash:redirect', '/profile')
    expect(consumeRedirect()).toBeNull()
    expect(sessionStorage.length).toBe(0)
  })

  it('clears a remembered path', () => {
    rememberRedirect('/join/tok-1')
    clearRedirect()
    expect(sessionStorage.length).toBe(0)
  })

  it('lifts a share-link join side into navigation state', () => {
    rememberRedirect('/m/share-tok?join=B')
    expect(consumeRedirectTarget()).toEqual({
      path: '/m/share-tok',
      autoJoinSide: 'B',
    })
    expect(consumeRedirectTarget()).toBeNull()
  })

  it('keeps invite paths unchanged', () => {
    rememberRedirect('/join/tok-1')
    expect(consumeRedirectTarget()).toEqual({ path: '/join/tok-1' })
  })
})
