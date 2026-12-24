import assert from "node:assert/strict"
import test from "node:test"
import {
  WEB_APPEARANCE_PREFS_EPOCH_KEY,
  WEB_APPEARANCE_SYNC_LEDGER_KEY,
  acknowledgeWebAppearanceCloudCaughtUp,
  acknowledgeWebAppearanceCloudEpoch,
  bumpPrefsEpochForUserWrite,
  getAckedEpochForUser,
  hasPendingWebAppearanceCloudSync,
  readPrefsEpoch,
} from "./syncLedger.ts"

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

function installWindow(ls: ReturnType<typeof mockLocalStorage>) {
  ;(globalThis as { localStorage?: typeof ls }).localStorage = ls as Storage
  ;(globalThis as { window?: { localStorage: Storage } }).window = {
    localStorage: ls as Storage,
  }
}

test("successful ack clears pending; newer write re-pends", () => {
  const ls = mockLocalStorage()
  installWindow(ls)
  const user = "user-a"
  assert.equal(hasPendingWebAppearanceCloudSync(user), false)
  const e1 = bumpPrefsEpochForUserWrite()
  assert.equal(e1, 1)
  assert.equal(hasPendingWebAppearanceCloudSync(user), true)
  acknowledgeWebAppearanceCloudEpoch(user, e1)
  assert.equal(hasPendingWebAppearanceCloudSync(user), false)
  assert.equal(getAckedEpochForUser(user), 1)
  bumpPrefsEpochForUserWrite()
  assert.equal(hasPendingWebAppearanceCloudSync(user), true)
})

test("stale ack does not roll back newer ack", () => {
  const ls = mockLocalStorage()
  installWindow(ls)
  const user = "user-a"
  bumpPrefsEpochForUserWrite()
  bumpPrefsEpochForUserWrite()
  acknowledgeWebAppearanceCloudEpoch(user, 2)
  acknowledgeWebAppearanceCloudEpoch(user, 1)
  assert.equal(getAckedEpochForUser(user), 2)
})

test("per-user ack does not leak across accounts", () => {
  const ls = mockLocalStorage()
  installWindow(ls)
  bumpPrefsEpochForUserWrite()
  acknowledgeWebAppearanceCloudEpoch("user-a", 1)
  assert.equal(hasPendingWebAppearanceCloudSync("user-a"), false)
  assert.equal(hasPendingWebAppearanceCloudSync("user-b"), true)
  acknowledgeWebAppearanceCloudCaughtUp("user-b")
  assert.equal(hasPendingWebAppearanceCloudSync("user-b"), false)
  assert.equal(getAckedEpochForUser("user-b"), 1)
})

test("readPrefsEpoch returns 0 when unset", () => {
  const ls = mockLocalStorage()
  installWindow(ls)
  assert.equal(readPrefsEpoch(), 0)
  ls.setItem(WEB_APPEARANCE_PREFS_EPOCH_KEY, "nope")
  assert.equal(readPrefsEpoch(), 0)
})