import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { resolveMobileWebHamburgerSection } from "./mobileWebHamburger.ts"

describe("resolveMobileWebHamburgerSection", () => {
  it("maps create destinations to the Create accordion", () => {
    assert.equal(resolveMobileWebHamburgerSection("/app"), "create")
    assert.equal(resolveMobileWebHamburgerSection("/create/post"), "create")
    assert.equal(resolveMobileWebHamburgerSection("/create/clip"), "create")
    assert.equal(resolveMobileWebHamburgerSection("/create/story"), "create")
  })

  it("maps journal destinations", () => {
    assert.equal(resolveMobileWebHamburgerSection("/dashboard"), "journal")
    assert.equal(resolveMobileWebHamburgerSection("/trades"), "journal")
    assert.equal(resolveMobileWebHamburgerSection("/trade/abc"), "journal")
    assert.equal(resolveMobileWebHamburgerSection("/calendar"), "journal")
    assert.equal(resolveMobileWebHamburgerSection("/scorecard"), "journal")
    assert.equal(resolveMobileWebHamburgerSection("/psychology/analytics"), "journal")
    assert.equal(resolveMobileWebHamburgerSection("/check-in-history"), "journal")
  })

  it("maps trading tools and progress destinations", () => {
    assert.equal(resolveMobileWebHamburgerSection("/analytics/propfirm"), "trading-tools")
    assert.equal(resolveMobileWebHamburgerSection("/analyst"), "trading-tools")
    assert.equal(resolveMobileWebHamburgerSection("/withdrawals"), "trading-tools")
    assert.equal(resolveMobileWebHamburgerSection("/backtest"), "trading-tools")
    assert.equal(resolveMobileWebHamburgerSection("/vault"), "trading-tools")
    assert.equal(resolveMobileWebHamburgerSection("/achievements"), "progress")
    assert.equal(resolveMobileWebHamburgerSection("/streaks"), "progress")
  })

  it("maps desktop Community destinations and room paths", () => {
    assert.equal(resolveMobileWebHamburgerSection("/community"), "community")
    assert.equal(resolveMobileWebHamburgerSection("/leaderboard"), "community")
    assert.equal(resolveMobileWebHamburgerSection("/explore"), "community")
    assert.equal(resolveMobileWebHamburgerSection("/room/abc"), "community")
  })

  it("maps account and support destinations", () => {
    assert.equal(resolveMobileWebHamburgerSection("/settings"), "account")
    assert.equal(resolveMobileWebHamburgerSection("/notifications"), "account")
    assert.equal(resolveMobileWebHamburgerSection("/referrals"), "account")
    assert.equal(resolveMobileWebHamburgerSection("/affiliate"), "account")
    assert.equal(resolveMobileWebHamburgerSection("/help"), "support")
    assert.equal(resolveMobileWebHamburgerSection("/privacy"), "support")
    assert.equal(resolveMobileWebHamburgerSection("/terms"), "support")
    assert.equal(resolveMobileWebHamburgerSection("/feature-requests"), "support")
  })

  it("leaves primary tab roots unsectioned", () => {
    assert.equal(resolveMobileWebHamburgerSection("/feed"), null)
    assert.equal(resolveMobileWebHamburgerSection("/profile/ada"), null)
    assert.equal(resolveMobileWebHamburgerSection("/messages"), null)
    assert.equal(resolveMobileWebHamburgerSection("/admin"), null)
    assert.equal(resolveMobileWebHamburgerSection("/import"), null)
  })
})