import assert from "node:assert/strict"
import test from "node:test"
import { isAdminAppPath } from "./adminPath.ts"

test("isAdminAppPath matches admin app routes only", () => {
  assert.equal(isAdminAppPath("/admin"), true)
  assert.equal(isAdminAppPath("/admin/users"), true)
  assert.equal(isAdminAppPath("/admin/analytics"), true)
  assert.equal(isAdminAppPath("/admin/beta-testimonials"), true)

  assert.equal(isAdminAppPath("/api/admin/demo"), false)
  assert.equal(isAdminAppPath("/api/admin-notify/submission"), false)
  assert.equal(isAdminAppPath("/administrator"), false)
  assert.equal(isAdminAppPath("/dashboard"), false)
  assert.equal(isAdminAppPath(null), false)
})