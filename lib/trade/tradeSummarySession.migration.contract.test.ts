import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { describe, it } from "node:test"

const migrationPath = path.join(
  process.cwd(),
  "supabase/migrations/20261129150000_trade_summary_json_session_field.sql"
)

describe("trade_summary_json session field migration", () => {
  it("adds stored session to trade_summary_json without account_id leakage", () => {
    const sql = fs.readFileSync(migrationPath, "utf8")
    assert.match(sql, /create or replace function public\.trade_summary_json/)
    assert.match(sql, /'session', nullif\(trim\(coalesce\(p_trade\.session, ''\)\), ''\)/)
    assert.doesNotMatch(sql, /'account_id'/)
    assert.doesNotMatch(sql, /'account_name'/)
  })
})