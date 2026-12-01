import test from "node:test"
import assert from "node:assert/strict"
import {
  isExploreSearchGenerationStale,
  nextExploreSearchGeneration,
} from "./exploreSearchGeneration.ts"

test("nextExploreSearchGeneration increments", () => {
  const a = nextExploreSearchGeneration(0)
  assert.equal(a.generation, 1)
  const b = nextExploreSearchGeneration(a.next)
  assert.equal(b.generation, 2)
})

test("isExploreSearchGenerationStale detects mismatch", () => {
  assert.equal(isExploreSearchGenerationStale(2, 2), false)
  assert.equal(isExploreSearchGenerationStale(1, 2), true)
})