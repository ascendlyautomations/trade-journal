import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { describe, it } from "node:test"

const root = path.resolve(import.meta.dirname, "..")
const migration = fs.readFileSync(
  path.join(root, "supabase/migrations/20261213120000_entitlement_security_phase1.sql"),
  "utf8"
)

describe("entitlement security phase 1 migration", () => {
  it("requires service role for creator redeem", () => {
    assert.match(migration, /rate_limit_is_service_role\(\)/)
    assert.match(
      migration,
      /grant execute on function public\.redeem_creator_access_code\(text, uuid\) to service_role/i
    )
  })

  it("adds profile INSERT privileged guard trigger", () => {
    assert.match(migration, /profiles_protect_privileged_insert_trigger/)
    assert.match(migration, /profiles_assert_safe_insert_privileged_defaults/)
  })

  it("reconciles RPC EXECUTE with denylist helpers", () => {
    assert.match(migration, /entitlement_phase1_function_authenticated_denied/)
    assert.match(migration, /entitlement_phase1_function_anon_allowed/)
  })
})