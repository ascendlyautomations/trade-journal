import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  buildMobileWebNavSections,
  collectDesktopSidebarDestinationHrefs,
  collectMobileWebHamburgerDestinationHrefs,
} from "./mobileWebNavConfig.ts"

const baseCtx = {
  pathname: "/dashboard",
  ownProfileHref: "/profile/demo-user",
  isAdmin: false,
  affiliateMenuItem: { label: "Affiliate Dashboard", href: "/affiliate/dashboard" },
}

describe("mobile web navigation parity", () => {
  it("exposes every desktop sidebar destination in the hamburger", () => {
    const desktop = collectDesktopSidebarDestinationHrefs(baseCtx)
    const mobile = collectMobileWebHamburgerDestinationHrefs(baseCtx)
    for (const href of desktop) {
      const base = href.split("#")[0] ?? href
      assert.ok(
        mobile.includes(base),
        `missing mobile hamburger destination for ${href}`
      )
    }
  })

  it("includes journal scorecard and omits check-in history from nav", () => {
    const sections = buildMobileWebNavSections(baseCtx)
    const journal = sections.find((s) => s.id === "journal")
    assert.ok(journal)
    const ids = journal.items.map((i) => i.id)
    assert.ok(ids.includes("scorecard"))
    assert.equal(ids.includes("check-in-history"), false)
  })

  it("includes affiliate dashboard below streaks in progress", () => {
    const sections = buildMobileWebNavSections(baseCtx)
    const progress = sections.find((s) => s.id === "progress")
    assert.ok(progress)
    const ids = progress.items.map((i) => i.id)
    const streakIdx = ids.indexOf("streaks")
    const affiliateIdx = ids.indexOf("affiliate-dashboard")
    assert.ok(streakIdx >= 0)
    assert.ok(affiliateIdx === streakIdx + 1)
    assert.equal(
      progress.items.find((i) => i.id === "affiliate-dashboard")?.href,
      "/affiliate/dashboard"
    )
  })

  it("includes settings as a standalone hamburger destination", () => {
    const destinations = collectMobileWebHamburgerDestinationHrefs(baseCtx)
    assert.ok(destinations.includes("/settings"))
    assert.equal(destinations.includes("/notifications"), false)
  })
})