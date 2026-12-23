import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  DESKTOP_APP_NAV_SECTIONS,
  collectDesktopNavItemIds,
  isDesktopNavItemActive,
  isOwnProfileNavPath,
  resolveDesktopNavItemHref,
} from "./desktopAppNavConfig.ts"

describe("desktopAppNavConfig", () => {
  it("uses approved section labels and order", () => {
    const labels = DESKTOP_APP_NAV_SECTIONS.map((s) => s.label)
    assert.deepEqual(labels, [
      "Journal",
      "Community",
      "Trading Tools",
      "Progress",
      "Account",
    ])
    const journalIds = DESKTOP_APP_NAV_SECTIONS[0].items.map((i) => i.id)
    assert.deepEqual(journalIds, [
      "dashboard",
      "trades",
      "calendar",
      "scorecard",
      "psychology-analytics",
    ])
    const communityIds = DESKTOP_APP_NAV_SECTIONS[1].items.map((i) => i.id)
    assert.deepEqual(communityIds, [
      "feed",
      "profile-community",
      "messages",
      "community",
      "explore",
      "leaderboard",
    ])
    const tradingToolsIds = DESKTOP_APP_NAV_SECTIONS[2].items.map((i) => i.id)
    assert.deepEqual(tradingToolsIds, [
      "propfirm",
      "payouts",
      "expense-tracker",
      "analyst",
      "psychology-coach",
      "backtest",
      "vault",
    ])
    const progressIds = DESKTOP_APP_NAV_SECTIONS[3].items.map((i) => i.id)
    assert.deepEqual(progressIds, ["achievements", "streaks"])
  })

  it("keeps unique navigation item ids", () => {
    const ids = collectDesktopNavItemIds()
    assert.equal(new Set(ids).size, ids.length)
    assert.ok(ids.includes("profile-community"))
    assert.ok(!ids.includes("profile-footer"))
    assert.ok(!ids.includes("import"))
  })

  it("routes Withdrawals to journal withdrawals, not affiliate payouts", () => {
    const payouts = DESKTOP_APP_NAV_SECTIONS.flatMap((s) => s.items).find(
      (i) => i.id === "payouts"
    )
    assert.ok(payouts)
    assert.equal(payouts.label, "Withdrawals")
    assert.equal(payouts.href, "/withdrawals")
    assert.deepEqual(payouts.matchPrefixes, ["/withdrawals"])
    assert.equal(
      isDesktopNavItemActive("/withdrawals", payouts),
      true
    )
    assert.equal(
      isDesktopNavItemActive("/withdrawals/abc", payouts),
      true
    )
    assert.equal(isDesktopNavItemActive("/payouts", payouts), false)
  })

  it("includes Expense Tracker at prop-firm-expenses", () => {
    const expense = DESKTOP_APP_NAV_SECTIONS.flatMap((s) => s.items).find(
      (i) => i.id === "expense-tracker"
    )
    assert.ok(expense)
    assert.equal(expense.href, "/prop-firm-expenses")
    assert.equal(expense.proOnly, true)
    assert.equal(
      isDesktopNavItemActive("/prop-firm-expenses", expense),
      true
    )
  })

  it("does not highlight Prop Firm when only on expense tracker", () => {
    const propFirm = DESKTOP_APP_NAV_SECTIONS.flatMap((s) => s.items).find(
      (i) => i.id === "propfirm"
    )
    assert.ok(propFirm)
    assert.equal(
      isDesktopNavItemActive("/prop-firm-expenses", propFirm),
      false
    )
  })

  it("resolves duplicate Profile destination via own-profile nav kind", () => {
    const profileCommunity = DESKTOP_APP_NAV_SECTIONS.flatMap((s) => s.items).find(
      (i) => i.id === "profile-community"
    )
    assert.ok(profileCommunity)
    const ownHref = "/profile/trader1"
    assert.equal(
      resolveDesktopNavItemHref(profileCommunity, ownHref),
      ownHref
    )
    assert.equal(
      isDesktopNavItemActive("/profile/trader1", profileCommunity, {
        ownProfileHref: ownHref,
      }),
      true
    )
    assert.equal(
      isDesktopNavItemActive("/profile/other-user", profileCommunity, {
        ownProfileHref: ownHref,
      }),
      false
    )
  })

  it("isOwnProfileNavPath treats insights as owner profile", () => {
    const ownHref = "/profile/trader1"
    assert.equal(isOwnProfileNavPath("/profile/insights", ownHref), true)
  })

  it("omits Import Trades from sidebar navigation", () => {
    const importItem = DESKTOP_APP_NAV_SECTIONS.flatMap((s) => s.items).find(
      (i) => i.id === "import"
    )
    assert.equal(importItem, undefined)
  })
})