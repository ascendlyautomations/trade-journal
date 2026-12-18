import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { isMobileWebCompactToolbarRoute } from "./mobileWebCompactToolbar.ts"

describe("isMobileWebCompactToolbarRoute", () => {
  it("is true for signed-in journal compact routes only", () => {
    assert.equal(isMobileWebCompactToolbarRoute("/dashboard", true), true)
    assert.equal(isMobileWebCompactToolbarRoute("/trades", true), true)
    assert.equal(isMobileWebCompactToolbarRoute("/calendar", true), true)
    assert.equal(isMobileWebCompactToolbarRoute("/scorecard", true), false)
    assert.equal(isMobileWebCompactToolbarRoute("/dashboard", false), false)
  })
})