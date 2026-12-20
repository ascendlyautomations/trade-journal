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
  affiliateMenuItem: { label: "Become an Affiliate", href: "/affiliate" },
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

  it("includes journal scorecard and check-in history links", () => {
    const sections = buildMobileWebNavSections(baseCtx)
    const journal = sections.find((s) => s.id === "journal")
    assert.ok(journal)
    const ids = journal.items.map((i) => i.id)
    assert.ok(ids.includes("scorecard"))
    assert.ok(ids.includes("check-in-history"))
  })

  it("includes settings as a standalone hamburger destination", () => {
    const destinations = collectMobileWebHamburgerDestinationHrefs(baseCtx)
    assert.ok(destinations.includes("/settings"))
    assert.equal(destinations.includes("/notifications"), false)
  })
})