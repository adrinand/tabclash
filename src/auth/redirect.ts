const REDIRECT_KEY = 'tabclash:redirect'

function hasControlCharacters(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    if (value.charCodeAt(index) < 0x20) {
      return true
    }
  }

  return false
}

/**
 * Restricts a post-sign-in destination to a same-origin app path, so a crafted
 * `from` value cannot bounce the user to another site.
 */
export function safeRedirectTarget(from: string | undefined): string {
  if (
    !from ||
    !from.startsWith('/') ||
    from.startsWith('//') ||
    from.includes('\\') ||
    hasControlCharacters(from)
  ) {
    return '/'
  }

  let url: URL
  let decodedPath: string

  try {
    url = new URL(from, window.location.origin)
    decodedPath = decodeURIComponent(url.pathname)
  } catch {
    return '/'
  }

  if (url.origin !== window.location.origin) {
    return '/'
  }

  if (
    !decodedPath.startsWith('/') ||
    decodedPath.startsWith('//') ||
    decodedPath.includes('\\') ||
    hasControlCharacters(decodedPath)
  ) {
    return '/'
  }

  const lowered = decodedPath.toLowerCase()

  if (lowered.startsWith('/signin') || lowered.startsWith('/auth/')) {
    return '/'
  }

  return `${url.pathname}${url.search}${url.hash}`
}

/**
 * Keeps the path a signed-out visitor was trying to reach across the OIDC
 * round-trip, which is a full-page navigation and cannot carry router state.
 */
export function rememberRedirect(path: string): void {
  try {
    sessionStorage.setItem(REDIRECT_KEY, safeRedirectTarget(path))
  } catch {
    // Storage can be unavailable (private mode); the redirect is a nicety.
  }
}

/** Clears any remembered destination, e.g. after sign-out or a cancelled flow. */
export function clearRedirect(): void {
  try {
    sessionStorage.removeItem(REDIRECT_KEY)
  } catch {
    // Storage can be unavailable.
  }
}

/**
 * Paths that start a flow which must survive the OIDC round-trip: group invite
 * links and authenticated match links.
 */
export function isRememberedFlowPath(path: string): boolean {
  return (
    path.startsWith('/join/') ||
    path === '/matches' ||
    path.startsWith('/matches/')
  )
}

/** Returns a remembered invite or match path without clearing it. */
export function peekRedirect(): string | null {
  try {
    const stored = sessionStorage.getItem(REDIRECT_KEY)

    if (!stored) {
      return null
    }

    const target = safeRedirectTarget(stored)
    return isRememberedFlowPath(target) ? target : null
  } catch {
    return null
  }
}

/** Returns and clears the remembered invite or match path, or null when there is none. */
export function consumeRedirect(): string | null {
  const target = peekRedirect()
  clearRedirect()
  return target
}
