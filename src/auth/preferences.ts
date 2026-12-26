export function timezoneChosenKey(userID: string): string {
  return `tabclash:timezone-chosen:${userID}`
}

export function hasChosenTimezone(userID: string): boolean {
  try {
    return localStorage.getItem(timezoneChosenKey(userID)) === '1'
  } catch {
    return false
  }
}

export function rememberTimezoneChoice(userID: string): void {
  try {
    localStorage.setItem(timezoneChosenKey(userID), '1')
  } catch {
    // Storage can be unavailable.
  }
}

export function detectBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''
  } catch {
    return ''
  }
}
