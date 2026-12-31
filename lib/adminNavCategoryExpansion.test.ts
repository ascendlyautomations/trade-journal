import assert from "node:assert/strict"
import test from "node:test"
import {
  __resetAdminNavCategoryExpansionForTests,
  __setAdminNavPersistedCategoriesForTests,
  adminNavCategoriesOpenForPathname,
  getAdminNavExpansionClientSnapshot,
  getAdminNavExpansionServerSnapshot,
  toggleAdminNavCategoryExpanded,
} from "./adminNavCategoryExpansion.ts"

test.beforeEach(() => {
  __resetAdminNavCategoryExpansionForTests()
})

test("server snapshot opens only categories containing the active route", () => {
  const serverUsers = getAdminNavExpansionServerSnapshot("/admin/users")
  assert.equal(serverUsers.has("users-community"), true)
  assert.equal(serverUsers.has("support"), false)

  const serverSupport = getAdminNavExpansionServerSnapshot("/admin/support")
  assert.equal(serverSupport.has("support"), true)
  assert.equal(serverSupport.has("overview"), false)
})

test("server snapshot is referentially stable when pathname unchanged", () => {
  const a = getAdminNavExpansionServerSnapshot("/admin/users")
  const b = getAdminNavExpansionServerSnapshot("/admin/users")
  assert.equal(a, b)
})

test("server snapshot reference changes when pathname changes", () => {
  const users = getAdminNavExpansionServerSnapshot("/admin/users")
  const support = getAdminNavExpansionServerSnapshot("/admin/support")
  assert.notEqual(users, support)
})

test("server and client snapshots match when no persisted storage (node)", () => {
  const path = "/admin/analytics"
  const server = getAdminNavExpansionServerSnapshot(path)
  const client = getAdminNavExpansionClientSnapshot(path)
  assert.deepEqual([...server].sort(), [...client].sort())
  assert.equal(server, client)
})

test("client snapshot is referentially stable across repeated reads", () => {
  const path = "/admin/feedback"
  const first = getAdminNavExpansionClientSnapshot(path)
  const second = getAdminNavExpansionClientSnapshot(path)
  assert.equal(first, second)
})

test("adminNavCategoriesOpenForPathname highlights reviews for legacy redirect path", () => {
  const open = adminNavCategoriesOpenForPathname("/admin/beta-testimonials")
  assert.equal(open.has("users-community"), true)
})

test("persisted preferences merge with active route and snapshots stay stable", () => {
  const path = "/admin/users"
  const before = getAdminNavExpansionClientSnapshot(path)
  assert.equal(before.has("users-community"), true)

  __setAdminNavPersistedCategoriesForTests(["support"])
  const afterPersist = getAdminNavExpansionClientSnapshot(path)
  assert.notEqual(before, afterPersist)
  assert.equal(afterPersist.has("users-community"), true)
  assert.equal(afterPersist.has("support"), true)

  const stable = getAdminNavExpansionClientSnapshot(path)
  assert.equal(afterPersist, stable)

  toggleAdminNavCategoryExpanded(path, "support")
  const afterToggle = getAdminNavExpansionClientSnapshot(path)
  assert.equal(afterToggle.has("support"), false)
  assert.equal(afterToggle.has("users-community"), true)
  const stableAfterToggle = getAdminNavExpansionClientSnapshot(path)
  assert.equal(afterToggle, stableAfterToggle)
})