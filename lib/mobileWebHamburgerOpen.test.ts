import assert from "node:assert/strict"
import test from "node:test"
import {
  getMobileWebHamburgerOpen,
  publishMobileWebHamburgerOpen,
  resetMobileWebHamburgerOpenForTests,
  subscribeMobileWebHamburgerOpen,
} from "./mobileWebHamburgerOpen.ts"

test("publishMobileWebHamburgerOpen notifies subscribers", () => {
  resetMobileWebHamburgerOpenForTests()
  let seen = getMobileWebHamburgerOpen()
  const unsubscribe = subscribeMobileWebHamburgerOpen(() => {
    seen = getMobileWebHamburgerOpen()
  })
  try {
    publishMobileWebHamburgerOpen(true)
    assert.equal(seen, true)
    publishMobileWebHamburgerOpen(false)
    assert.equal(seen, false)
  } finally {
    unsubscribe()
    resetMobileWebHamburgerOpenForTests()
  }
})