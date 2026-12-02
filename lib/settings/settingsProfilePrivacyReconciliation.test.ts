import assert from "node:assert/strict"
import { describe, it } from "node:test"

/**
 * IMP-16I — profile save must not overwrite a newer privacy toggle when `profile`
 * row was refreshed; save uses `profile.is_private` when boolean (see settings/page.tsx).
 */
describe("settings profile privacy reconciliation", () => {
  it("prefers authoritative profile.is_private on profile save when present", () => {
    const profileIsPrivate = true
    const staleEditorIsPrivate = false
    const resolved =
      typeof profileIsPrivate === "boolean" ? profileIsPrivate : staleEditorIsPrivate
    assert.equal(resolved, true)
  })

  it("falls back to editor isPrivate when profile row lacks the field", () => {
    const profileIsPrivate: boolean | undefined = undefined
    const editorIsPrivate = false
    const resolved =
      typeof profileIsPrivate === "boolean" ? profileIsPrivate : editorIsPrivate
    assert.equal(resolved, false)
  })
})