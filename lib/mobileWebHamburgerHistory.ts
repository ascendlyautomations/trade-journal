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

/**
 * Drop the hamburger marker from the current history entry without navigating.
 * Use when following an in-app link so `history.back()` does not undo navigation.
 */
export function stripMobileWebHamburgerHistoryState() {
  if (typeof window === "undefined") return
  if (!isMobileWebHamburgerHistoryState(window.history.state)) return
  const state = window.history.state
  if (state && typeof state === "object") {
    const next = { ...(state as Record<string, unknown>) }
    delete next[HAMBURGER_HISTORY_STATE]
    window.history.replaceState(
      Object.keys(next).length > 0 ? next : {},
      ""
    )
    return
  }
  window.history.replaceState({}, "")
}