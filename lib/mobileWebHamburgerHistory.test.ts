import assert from "node:assert/strict"
import test from "node:test"
import {
  isMobileWebHamburgerHistoryState,
  stripMobileWebHamburgerHistoryState,
} from "./mobileWebHamburgerHistory.ts"

test("stripMobileWebHamburgerHistoryState removes marker without back navigation", () => {
  if (typeof window === "undefined") return
  const originalBack = window.history.back
  let backCalls = 0
  window.history.back = () => {
    backCalls += 1
  }
  try {
    window.history.replaceState({ "tt-mobile-web-hamburger": true, foo: 1 }, "")
    assert.equal(isMobileWebHamburgerHistoryState(window.history.state), true)
    stripMobileWebHamburgerHistoryState()
    assert.equal(backCalls, 0)
    assert.equal(isMobileWebHamburgerHistoryState(window.history.state), false)
    assert.equal(
      (window.history.state as { foo?: number }).foo,
      1
    )
  } finally {
    window.history.back = originalBack
    window.history.replaceState({}, "")
  }
})