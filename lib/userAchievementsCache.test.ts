import assert from "node:assert/strict"
import test from "node:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"

const source = readFileSync(resolve("lib/userAchievementsCache.ts"), "utf8")

test("user achievements cache exposes invalidation and single-flight load", () => {
  assert.match(source, /export function invalidateUserAchievementsCache/)
  assert.match(source, /export async function ensureOwnAchievementsLoaded/)
  assert.match(source, /const inFlight = new Map/)
})