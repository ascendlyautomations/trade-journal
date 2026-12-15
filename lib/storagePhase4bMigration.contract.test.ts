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

  it("B1 creates private buckets and signing RPCs", () => {
    const sql = readMigration("20261216130000_storage_b1_private_media_infrastructure.sql")
    assert.match(sql, /'dm-attachments'/)
    assert.match(sql, /'dm-audio'/)
    assert.match(sql, /'room-attachments'/)
    assert.match(sql, /rpc_v1_register_private_media_object/)
    assert.match(sql, /rpc_v1_authorize_private_media_read/)
    assert.match(sql, /private_media_bucket/)
  })
})