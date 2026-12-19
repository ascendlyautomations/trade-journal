import assert from "node:assert/strict"
import test from "node:test"
import {
  MOBILE_WEB_OPEN_HAMBURGER_EVENT,
  MOBILE_WEB_TOGGLE_HAMBURGER_EVENT,
  closeMobileWebHamburgerMenu,
  openMobileWebHamburgerMenu,
  toggleMobileWebHamburgerMenu,
} from "./mobileWebShellEvents.ts"

test("open and close helpers use the shared toggle event name", () => {
  assert.equal(MOBILE_WEB_OPEN_HAMBURGER_EVENT, MOBILE_WEB_TOGGLE_HAMBURGER_EVENT)
  assert.equal(typeof toggleMobileWebHamburgerMenu, "function")
  assert.equal(typeof openMobileWebHamburgerMenu, "function")
  assert.equal(typeof closeMobileWebHamburgerMenu, "function")
})