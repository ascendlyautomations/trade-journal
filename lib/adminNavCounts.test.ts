import assert from "node:assert/strict"
import test from "node:test"
import {
  adminNavBadgeDisplay,
  adminNavCountNumeric,
  unavailableAdminNavCounts,
} from "./adminNavCounts.ts"

test("adminNavBadgeDisplay distinguishes loading, zero, count, and unavailable", () => {
  assert.deepEqual(adminNavBadgeDisplay({ kind: "loading" }), {
    show: true,
    text: "…",
    variant: "loading",
  })
  assert.deepEqual(adminNavBadgeDisplay({ kind: "ready", value: 0 }), {
    show: false,
    text: "",
    variant: "count",
  })
  assert.deepEqual(adminNavBadgeDisplay({ kind: "ready", value: 3 }), {
    show: true,
    text: "3",
    variant: "count",
  })
  assert.deepEqual(adminNavBadgeDisplay({ kind: "unavailable" }), {
    show: true,
    text: "—",
    variant: "unavailable",
  })
})

test("adminNavCountNumeric returns null unless ready", () => {
  assert.equal(adminNavCountNumeric({ kind: "loading" }), null)
  assert.equal(adminNavCountNumeric({ kind: "unavailable" }), null)
  assert.equal(adminNavCountNumeric({ kind: "ready", value: 7 }), 7)
})

test("unavailableAdminNavCounts marks every queue key unavailable", () => {
  const map = unavailableAdminNavCounts("denied")
  assert.equal(Object.keys(map).length, 9)
  for (const state of Object.values(map)) {
    assert.equal(state.kind, "unavailable")
    if (state.kind === "unavailable") {
      assert.equal(state.message, "denied")
    }
  }
})