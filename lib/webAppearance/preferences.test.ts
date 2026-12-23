import assert from "node:assert/strict"
import test from "node:test"
import { deriveCustomAppearanceCssVars } from "./deriveTokens.ts"
import { defaultCustomPalette } from "./customPalette.ts"
import {
  WEB_APPEARANCE_DERIVED_VARS_STORAGE_KEY,
  WEB_APPEARANCE_PREFS_STORAGE_KEY,
  ensureDerivedCustomVars,
  getWebAppearanceLocalWriteGeneration,
  writeWebAppearancePreferencesLocal,
} from "./preferences.ts"
import { parseWebAppearancePreferences } from "./validate.ts"

function mockLocalStorage() {
  const store = new Map<string, string>()
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value)
    },
    removeItem: (key: string) => {
      store.delete(key)
    },
    store,
  }
}

test("ensureDerivedCustomVars rebuilds cache from custom prefs when missing", () => {
  const ls = mockLocalStorage()
  const tokens = defaultCustomPalette("dark")
  tokens.page = "#b6cce2"
  tokens.positive = "#058f38"
  const prefs = parseWebAppearancePreferences({
    version: 1,
    mode: "custom",
    custom: { basePreset: "dark", tokens },
    activeSavedPresetId: null,
  })
  ls.setItem(WEB_APPEARANCE_PREFS_STORAGE_KEY, JSON.stringify(prefs))
  ;(globalThis as { localStorage?: typeof ls }).localStorage = ls as Storage

  ;(globalThis as { window?: { localStorage: Storage } }).window = { localStorage: ls as Storage }
  const vars = ensureDerivedCustomVars(prefs, { persist: true })
  assert.ok(vars)
  assert.equal(vars["--tt-page"], "#b6cce2")
  assert.equal(vars["--tt-positive"], "#058f38")
  const cached = ls.getItem(WEB_APPEARANCE_DERIVED_VARS_STORAGE_KEY)
  assert.ok(cached)
  const parsed = JSON.parse(cached!) as Record<string, string>
  assert.equal(parsed["--tt-page"], "#b6cce2")
})

test("ensureDerivedCustomVars returns null for non-custom mode", () => {
  const prefs = parseWebAppearancePreferences({
    version: 1,
    mode: "dark",
    custom: { basePreset: "dark", tokens: defaultCustomPalette("dark") },
  })
  assert.equal(ensureDerivedCustomVars(prefs, { persist: false }), null)
})

test("local write generation bumps on each prefs write", () => {
  const ls = mockLocalStorage()
  ;(globalThis as { localStorage?: typeof ls }).localStorage = ls as Storage
  ;(globalThis as { window?: { localStorage: Storage } }).window = {
    localStorage: ls as Storage,
  }
  const before = getWebAppearanceLocalWriteGeneration()
  const prefs = parseWebAppearancePreferences({
    version: 1,
    mode: "light",
    custom: { basePreset: "dark", tokens: defaultCustomPalette("dark") },
  })
  writeWebAppearancePreferencesLocal(prefs)
  assert.ok(getWebAppearanceLocalWriteGeneration() > before)
})

test("derived cache invalid JSON triggers rebuild", () => {
  const ls = mockLocalStorage()
  const tokens = defaultCustomPalette("light")
  const prefs = parseWebAppearancePreferences({
    version: 1,
    mode: "custom",
    custom: { basePreset: "light", tokens },
  })
  ls.setItem(WEB_APPEARANCE_PREFS_STORAGE_KEY, JSON.stringify(prefs))
  ls.setItem(WEB_APPEARANCE_DERIVED_VARS_STORAGE_KEY, JSON.stringify({}))
  ;(globalThis as { localStorage?: typeof ls }).localStorage = ls as Storage
  ;(globalThis as { window?: { localStorage: Storage } }).window = { localStorage: ls as Storage }

  const vars = ensureDerivedCustomVars(prefs, { persist: true })
  assert.ok(vars)
  assert.equal(vars["--tt-page"], deriveCustomAppearanceCssVars(tokens, "light")["--tt-page"])
})