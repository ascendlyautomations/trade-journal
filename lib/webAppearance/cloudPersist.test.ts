import assert from "node:assert/strict"
import test from "node:test"
import { defaultCustomPalette } from "./customPalette.ts"
import {
  __overrideWebAppearanceCloudSaveForTests,
  drainWebAppearanceSaveChainForTests,
  flushWebAppearanceCloudSave,
  queueWebAppearancePreferencesCloudSync,
} from "./cloudPersist.ts"
import { writeWebAppearancePreferencesLocal } from "./preferences.ts"
import { bumpPrefsEpochForUserWrite, getAckedEpochForUser } from "./syncLedger.ts"
import { parseWebAppearancePreferences } from "./validate.ts"

const USER = "11111111-1111-4111-8111-111111111111"

function mockLocalStorage() {
  const store = new Map<string, string>()
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
    store,
  }
}

function installWindow(ls: ReturnType<typeof mockLocalStorage>) {
  ;(globalThis as { localStorage?: typeof ls }).localStorage = ls as Storage
  ;(globalThis as { window?: { localStorage: Storage } }).window = {
    localStorage: ls as Storage,
  }
}

test("serialized cloud queue drops superseded saves during rapid switching", async () => {
  const ls = mockLocalStorage()
  installWindow(ls)

  const modes: string[] = []
  __overrideWebAppearanceCloudSaveForTests(async (_userId, prefs) => {
    modes.push(prefs.mode)
    return { ok: true }
  }, USER)

  try {
    const light = parseWebAppearancePreferences({
      version: 1,
      mode: "light",
      custom: { basePreset: "dark", tokens: defaultCustomPalette("dark") },
    })
    const og = parseWebAppearancePreferences({
      version: 1,
      mode: "og",
      custom: { basePreset: "dark", tokens: defaultCustomPalette("dark") },
    })

    writeWebAppearancePreferencesLocal(light, { userInitiated: true })
    queueWebAppearancePreferencesCloudSync(light)
    writeWebAppearancePreferencesLocal(og, { userInitiated: true })
    queueWebAppearancePreferencesCloudSync(og)

    await drainWebAppearanceSaveChainForTests()

    assert.deepEqual(modes, ["og"])
    assert.equal(getAckedEpochForUser(USER), 2)
  } finally {
    __overrideWebAppearanceCloudSaveForTests(null, null)
  }
})

test("failed cloud save leaves epoch pending for retry", async () => {
  const ls = mockLocalStorage()
  installWindow(ls)

  __overrideWebAppearanceCloudSaveForTests(async () => ({ ok: false, message: "network" }), USER)
  try {
    const prefs = parseWebAppearancePreferences({
      version: 1,
      mode: "light",
      custom: { basePreset: "dark", tokens: defaultCustomPalette("dark") },
    })
    writeWebAppearancePreferencesLocal(prefs, { userInitiated: true })
    const epoch = bumpPrefsEpochForUserWrite()
    const result = await flushWebAppearanceCloudSave(epoch, prefs)
    assert.equal(result.ok, false)
    assert.equal(getAckedEpochForUser(USER), -1)
  } finally {
    __overrideWebAppearanceCloudSaveForTests(null, null)
  }
})