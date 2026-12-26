import { afterEach, describe, expect, it } from 'vitest'
import {
  clearRedirect,
  consumeRedirect,
  isRememberedFlowPath,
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

  it('remembers authenticated match links', () => {
    rememberRedirect('/matches/match-1')
    expect(consumeRedirect()).toBe('/matches/match-1')
  })

  it('ignores and clears a remembered non-flow path', () => {
    sessionStorage.setItem('tabclash:redirect', '/profile')
    expect(consumeRedirect()).toBeNull()
    expect(sessionStorage.length).toBe(0)
  })

  it('ignores removed public share links', () => {
    sessionStorage.setItem('tabclash:redirect', '/m/share-tok')
    expect(consumeRedirect()).toBeNull()
  })

  it('clears a remembered path', () => {
    rememberRedirect('/join/tok-1')
    clearRedirect()
    expect(sessionStorage.length).toBe(0)
  })

  it('identifies remembered flow paths', () => {
    expect(isRememberedFlowPath('/join/tok')).toBe(true)
    expect(isRememberedFlowPath('/matches/match-1')).toBe(true)
    expect(isRememberedFlowPath('/matches')).toBe(true)
    expect(isRememberedFlowPath('/m/token')).toBe(false)
    expect(isRememberedFlowPath('/profile')).toBe(false)
  })
})
