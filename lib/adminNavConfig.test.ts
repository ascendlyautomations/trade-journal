import assert from "node:assert/strict"
import test from "node:test"
import {
  ADMIN_NAV_CATEGORIES,
  adminNavItemIsActive,
  findAdminNavCategoryForPath,
  findAdminNavItemForPath,
  listAdminNavDestinations,
} from "./adminNavConfig.ts"

const EXPECTED_HREFS = [
  "/admin",
  "/admin/analytics",
  "/admin/activity",
  "/admin/users",
  "/admin/content-reports",
  "/admin/reviews",
  "/admin/support",
  "/admin/csv-support",
  "/admin/bug-reports",
  "/admin/feature-requests",
  "/admin/feedback",
  "/admin/beta",
  "/admin/affiliates",
  "/admin/payout-requests",
  "/admin/updates",
  "/admin/demo",
] as const

test("admin nav lists sixteen functional destinations", () => {
  const destinations = listAdminNavDestinations()
  assert.equal(destinations.length, 16)
  const hrefs = destinations.map((d) => d.href).sort()
  assert.deepEqual(hrefs, [...EXPECTED_HREFS].sort())
})

test("dashboard active only on exact /admin", () => {
  const dashboard = ADMIN_NAV_CATEGORIES[0].items[0]
  assert.equal(adminNavItemIsActive("/admin", dashboard), true)
  assert.equal(adminNavItemIsActive("/admin/users", dashboard), false)
  assert.equal(adminNavItemIsActive("/admin/analytics", dashboard), false)
})

test("reviews matches legacy beta-testimonials path", () => {
  const reviews = ADMIN_NAV_CATEGORIES[1].items.find((i) => i.id === "reviews")
  assert.ok(reviews)
  assert.equal(adminNavItemIsActive("/admin/beta-testimonials", reviews!), true)
  assert.equal(findAdminNavItemForPath("/admin/beta-testimonials")?.id, "reviews")
  assert.equal(findAdminNavCategoryForPath("/admin/beta-testimonials")?.id, "users-community")
})

test("nested admin paths highlight parent nav item", () => {
  assert.equal(findAdminNavItemForPath("/admin/users/abc")?.href, "/admin/users")
})