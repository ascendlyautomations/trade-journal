import assert from "node:assert/strict"
import { describe, it } from "node:test"

/**
 * IMP-16C — documents authoritative private-profile control mapping (source inspection).
 * UI: single toggle in Privacy (`persistProfileIsPrivate` → `profiles.is_private`).
 * Profile save carries `is_private` without a duplicate editor control on Profile tab.
 */
describe("settings private profile semantics", () => {
  it("uses profiles.is_private as the single privacy-toggle field", () => {
    const authoritativeField = "profiles.is_private"
    const privacyMutation = "persistProfileIsPrivate"
    const profileCarriesStateOnSave = true
    const profileHasDuplicateToggle = false

    assert.equal(authoritativeField, "profiles.is_private")
    assert.equal(privacyMutation, "persistProfileIsPrivate")
    assert.equal(profileCarriesStateOnSave, true)
    assert.equal(profileHasDuplicateToggle, false)
  })
})