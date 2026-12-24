import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  SETTINGS_LEGAL_DESTINATIONS,
  SETTINGS_SUPPORT_DESTINATIONS,
} from "./settingsSupportLegalDestinations.ts"

describe("settings support destinations", () => {
  it("includes contact support and bug report page links", () => {
    const ids = SETTINGS_SUPPORT_DESTINATIONS.map((row) => row.id)
    assert.ok(ids.includes("contact-support"))
    assert.ok(ids.includes("bug-report"))
    assert.ok(!ids.includes("withdrawals"))
    assert.ok(!ids.includes("prop-firm-expenses"))
    const bug = SETTINGS_SUPPORT_DESTINATIONS.find((row) => row.id === "bug-report")
    assert.equal(bug?.href, "/report-bug")
    const review = SETTINGS_SUPPORT_DESTINATIONS.find((row) => row.id === "leave-review")
    assert.equal(review?.href, "/leave-review")
  })
})

describe("settings legal destinations", () => {
  it("opens core policies in new tab", () => {
    for (const row of SETTINGS_LEGAL_DESTINATIONS) {
      assert.equal(row.newTab, true)
      assert.ok(row.href.startsWith("/"))
    }
    const affiliate = SETTINGS_LEGAL_DESTINATIONS.find((row) => row.id === "affiliate-terms")
    assert.equal(affiliate?.href, "/affiliate-terms")
  })
})