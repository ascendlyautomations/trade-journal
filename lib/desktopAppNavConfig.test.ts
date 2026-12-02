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
      "Analytics & Tools",
      "Prop & Finances",
      "Progress & Data",
      "Account",
    ])
    const journalIds = DESKTOP_APP_NAV_SECTIONS[0].items.map((i) => i.id)
    assert.deepEqual(journalIds, [
      "dashboard",
      "trades",
      "calendar",
      "scorecard",
    ])
    const communityIds = DESKTOP_APP_NAV_SECTIONS[1].items.map((i) => i.id)
    assert.deepEqual(communityIds, [
      "feed",
      "profile-community",
      "explore",
      "messages",
      "community",
      "leaderboard",
      "vault",
    ])
  })

  it("keeps unique navigation item ids", () => {
    const ids = collectDesktopNavItemIds()
    assert.equal(new Set(ids).size, ids.length)
    assert.ok(ids.includes("profile-community"))
    assert.ok(!ids.includes("profile-footer"))
  })

  it("routes Trading Payouts to journal withdrawals, not affiliate payouts", () => {
    const payouts = DESKTOP_APP_NAV_SECTIONS.flatMap((s) => s.items).find(
      (i) => i.id === "payouts"
    )
    assert.ok(payouts)
    assert.equal(payouts.label, "Trading Payouts")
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

  it("labels Import Trades in Progress & Data", () => {
    const importItem = DESKTOP_APP_NAV_SECTIONS.flatMap((s) => s.items).find(
      (i) => i.id === "import"
    )
    assert.ok(importItem)
    assert.equal(importItem.label, "Import Trades")
  })
})