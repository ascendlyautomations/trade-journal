import assert from "node:assert/strict"
import { test } from "node:test"
import {
  buildExploreProfileSearchFilter,
  sanitizeExploreIlikeTerm,
} from "./exploreSearchQuery.ts"

test("sanitize strips ilike wildcards", () => {
  assert.equal(sanitizeExploreIlikeTerm("a%b_c"), "abc")
})

test("profile search filter needs two chars", () => {
  assert.equal(buildExploreProfileSearchFilter("a"), null)
  assert.match(buildExploreProfileSearchFilter("alex")!, /username.ilike/)
  assert.match(buildExploreProfileSearchFilter("alex")!, /name.ilike/)
})
export {}