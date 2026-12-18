import assert from "node:assert/strict"
import test from "node:test"
import { defaultCustomPalette } from "./customPalette.ts"
import { parseWebAppearancePreferences } from "./validate.ts"
import {
  applySavedCustomPreset,
  deleteSavedCustomPreset,
  listSavedCustomPresets,
  saveCurrentCustomAsNewPreset,
  updateSavedCustomPresetFromDraft,
} from "./savedCustomPresets.ts"
import { MAX_SAVED_CUSTOM_PRESETS } from "./types.ts"

const PRESET_ID_A = "11111111-1111-4111-8111-111111111111"
const PRESET_ID_B = "22222222-2222-4222-8222-222222222222"
const PRESET_ID_C = "33333333-3333-4333-8333-333333333333"
const PRESET_ID_D = "44444444-4444-4444-8444-444444444444"

function basePrefs() {
  return parseWebAppearancePreferences({
    version: 1,
    mode: "custom",
    custom: { basePreset: "dark", tokens: defaultCustomPalette("dark") },
    savedCustomPresets: [],
    activeSavedPresetId: null,
  })
}

test("parseWebAppearancePreferences keeps at most three saved presets", () => {
  const many = Array.from({ length: 5 }, (_, i) => ({
    id: `${String(10000000 + i).padStart(8, "0")}-0000-4000-8000-${String(i).padStart(12, "0")}`,
    name: `Preset ${i}`,
    basePreset: "dark",
    tokens: defaultCustomPalette("dark"),
    updatedAt: "2026-01-01T00:00:00.000Z",
  }))
  const parsed = parseWebAppearancePreferences({
    version: 1,
    mode: "dark",
    custom: { basePreset: "dark", tokens: defaultCustomPalette("dark") },
    savedCustomPresets: many,
  })
  assert.equal(parsed.savedCustomPresets?.length, MAX_SAVED_CUSTOM_PRESETS)
})

test("saveCurrentCustomAsNewPreset enforces three preset limit", () => {
  let prefs = basePrefs()
  let n = 0
  const ids = [PRESET_ID_A, PRESET_ID_B, PRESET_ID_C]
  for (const id of ids) {
    const result = saveCurrentCustomAsNewPreset(prefs, `Slot ${++n}`, () => id)
    assert.equal(result.ok, true)
    if (result.ok) prefs = result.prefs
  }
  assert.equal(listSavedCustomPresets(prefs).length, 3)
  const blocked = saveCurrentCustomAsNewPreset(prefs, "Fourth", () => PRESET_ID_D)
  assert.equal(blocked.ok, false)
  if (!blocked.ok) assert.equal(blocked.code, "limit_reached")
})

test("applySavedCustomPreset updates custom colors and active id", () => {
  const tokens = { ...defaultCustomPalette("light"), accent: "#112233" }
  let prefs = parseWebAppearancePreferences({
    version: 1,
    mode: "dark",
    custom: { basePreset: "dark", tokens: defaultCustomPalette("dark") },
    savedCustomPresets: [
      {
        id: PRESET_ID_A,
        name: "Ocean",
        basePreset: "light",
        tokens,
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ],
  })
  const applied = applySavedCustomPreset(prefs, PRESET_ID_A)
  assert.equal(applied.ok, true)
  if (applied.ok) {
    prefs = applied.prefs
    assert.equal(prefs.mode, "custom")
    assert.equal(prefs.activeSavedPresetId, PRESET_ID_A)
    assert.equal(prefs.custom.tokens.accent, "#112233")
    assert.equal(prefs.custom.basePreset, "light")
  }
})

test("update and delete saved presets", () => {
  let prefs = basePrefs()
  const created = saveCurrentCustomAsNewPreset(prefs, "Original", () => PRESET_ID_A)
  assert.equal(created.ok, true)
  if (!created.ok) return
  prefs = created.prefs
  prefs = parseWebAppearancePreferences({
    ...prefs,
    custom: {
      basePreset: "og",
      tokens: { ...defaultCustomPalette("og"), page: "#010203" },
    },
  })
  const updated = updateSavedCustomPresetFromDraft(prefs, PRESET_ID_A)
  assert.equal(updated.ok, true)
  if (updated.ok) {
    prefs = updated.prefs
    const row = listSavedCustomPresets(prefs)[0]!
    assert.equal(row.basePreset, "og")
    assert.equal(row.tokens.page, "#010203")
  }
  const removed = deleteSavedCustomPreset(prefs, PRESET_ID_A)
  assert.equal(removed.ok, true)
  if (removed.ok) {
    assert.equal(listSavedCustomPresets(removed.prefs).length, 0)
    assert.equal(removed.prefs.activeSavedPresetId, null)
  }
})

test("legacy preferences without saved presets stay valid", () => {
  const legacy = parseWebAppearancePreferences({
    version: 1,
    mode: "dark",
    custom: { basePreset: "dark", tokens: defaultCustomPalette("dark") },
  })
  assert.deepEqual(legacy.savedCustomPresets, [])
  assert.equal(legacy.activeSavedPresetId, null)
})