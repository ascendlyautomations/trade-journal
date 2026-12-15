import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { describe, it } from "node:test"

const root = process.cwd()

describe("admin security phase 2 migration contract", () => {
  it("narrows rpc_v1_admin denylist for demo RPCs and revokes admin_users DML", () => {
    const sql = fs.readFileSync(
      path.join(root, "supabase/migrations/20261214120000_admin_security_phase2.sql"),
      "utf8"
    )
    assert.match(
      sql,
      /rpc_v1_admin_demo',\s*'rpc_v1_admin_demo_media_refs/
    )
    assert.match(sql, /grant execute on function public\.rpc_v1_admin_demo\(text, jsonb\) to authenticated/i)
    assert.match(sql, /admin_list_admin_user_ids/)
    assert.match(sql, /revoke insert, update, delete on table public\.admin_users from authenticated/i)
  })
})