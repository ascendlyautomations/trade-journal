import assert from "node:assert/strict"
import test from "node:test"
import { shouldHideMobileWebOpenInAppBarForSession } from "./mobileWebOpenInApp.ts"

test("signed-in app routes hide the Open in App bar", () => {
  assert.equal(
    shouldHideMobileWebOpenInAppBarForSession(true, "/profile/demo-user"),
    true
  )
  assert.equal(shouldHideMobileWebOpenInAppBarForSession(true, "/feed"), true)
  assert.equal(shouldHideMobileWebOpenInAppBarForSession(false, "/profile/x"), false)
  assert.equal(shouldHideMobileWebOpenInAppBarForSession(true, "/login"), false)
})