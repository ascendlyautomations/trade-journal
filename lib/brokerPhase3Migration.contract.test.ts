import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { describe, it } from "node:test"

const root = process.cwd()

describe("broker security phase 3 migration contract", () => {
  it("revokes client table and credentials_ciphertext column access", () => {
    const sql = fs.readFileSync(
      path.join(root, "supabase/migrations/20261214140000_broker_security_phase3.sql"),
      "utf8"
    )
    assert.match(
      sql,
      /revoke all on table public\.broker_integration_connections from anon, authenticated/i
    )
    assert.match(
      sql,
      /revoke select \(credentials_ciphertext\) on table public\.broker_integration_connections from anon, authenticated/i
    )
  })

  it("rollback restores authenticated table grants", () => {
    const sql = fs.readFileSync(
      path.join(
        root,
        "supabase/migrations/rollbacks/20261214140000_broker_security_phase3_rollback.sql"
      ),
      "utf8"
    )
    assert.match(sql, /grant select, insert, update, delete on table public\.broker_integration_connections/i)
  })
})