import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { describe, it } from "node:test"

const root = process.cwd()

function readMigration(name: string): string {
  return fs.readFileSync(path.join(root, "supabase/migrations", name), "utf8")
}

describe("storage Phase 4B migrations", () => {
  it("B0 removes S-01 legacy policies", () => {
    const sql = readMigration("20261216120000_storage_b0_legacy_policy_cleanup.sql")
    assert.match(sql, /drop policy if exists "Allow reads"/)
    assert.match(sql, /drop policy if exists "Allow uploads"/)
    assert.match(sql, /screenshots_storage_path_owned_by_caller/)
  })

})