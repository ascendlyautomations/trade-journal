import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  SETTINGS_LEGAL_DESTINATIONS,
  SETTINGS_SUPPORT_DESTINATIONS,
} from "./settingsSupportLegalDestinations.ts"

describe("settings support destinations", () => {
  it("includes contact support and bug report action", () => {
    const ids = SETTINGS_SUPPORT_DESTINATIONS.map((row) => row.id)
    assert.ok(ids.includes("contact-support"))
    assert.ok(ids.includes("bug-report"))
    const bug = SETTINGS_SUPPORT_DESTINATIONS.find((row) => row.id === "bug-report")
    assert.equal(bug && bug.kind === "action" ? bug.action : null, "bug-report")
  })

  it("withdrawals route is journal ledger not affiliate payouts", () => {
    const withdrawals = SETTINGS_SUPPORT_DESTINATIONS.find((row) => row.id === "withdrawals")
    assert.equal(withdrawals && withdrawals.kind === "link" ? withdrawals.href : null, "/withdrawals")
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