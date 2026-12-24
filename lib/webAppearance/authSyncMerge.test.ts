import assert from "node:assert/strict"
import test from "node:test"
import { defaultCustomPalette } from "./customPalette.ts"
import { resolveAppearanceAuthSync } from "./authSyncMerge.ts"
import { parseWebAppearancePreferences } from "./validate.ts"

function prefs(mode: "dark" | "light" | "og" | "custom") {
  return parseWebAppearancePreferences({
    version: 1,
    mode,
    custom: { basePreset: "dark", tokens: defaultCustomPalette("dark") },
    savedCustomPresets: [],
    activeSavedPresetId: null,
  })
}

test("auth sync noop when local matches remote", () => {
  const local = prefs("light")
  const result = resolveAppearanceAuthSync(local, local, { pendingLocalCloudSync: false })
  assert.equal(result.action, "noop")
})

test("auth sync applies remote when cloud is caught up on this account", () => {
  const local = prefs("dark")
  const remote = prefs("light")
  const result = resolveAppearanceAuthSync(local, remote, { pendingLocalCloudSync: false })
  assert.deepEqual(result, { action: "apply_remote", prefs: remote })
})

test("auth sync pushes local when epoch pending for this account", () => {
  const local = prefs("og")
  const remote = prefs("dark")
  const result = resolveAppearanceAuthSync(local, remote, { pendingLocalCloudSync: true })
  assert.deepEqual(result, { action: "push_local", prefs: local })
})