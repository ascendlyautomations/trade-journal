const HAMBURGER_HISTORY_STATE = "tt-mobile-web-hamburger"

export function pushMobileWebHamburgerHistoryState() {
  if (typeof window === "undefined") return
  window.history.pushState({ [HAMBURGER_HISTORY_STATE]: true }, "")
}

export function isMobileWebHamburgerHistoryState(state: unknown): boolean {
  return (
    typeof state === "object" &&
    state != null &&
    (state as Record<string, unknown>)[HAMBURGER_HISTORY_STATE] === true
  )
}

/** Close the sheet when the user uses the browser back gesture. */
export function backMobileWebHamburgerHistoryState() {
  if (typeof window === "undefined") return
  if (isMobileWebHamburgerHistoryState(window.history.state)) {
    window.history.back()
    return
  }
}