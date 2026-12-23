import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { describe, it } from "node:test"

const migrationPath = path.join(
  process.cwd(),
  "supabase/migrations/20261222200000_trading_account_trade_label_sync_rpc.sql"
)

describe("trading account trade label sync migration", () => {
  it("adds owner-only SECURITY DEFINER RPC bound to auth.uid() and account ownership", () => {
    const sql = fs.readFileSync(migrationPath, "utf8")
    assert.match(sql, /rpc_v1_sync_trades_account_denormalized/)
    assert.match(sql, /security definer/)
    assert.match(sql, /a\.user_id = v_uid/)
    assert.match(sql, /t\.user_id = v_uid/)
    assert.doesNotMatch(sql, /set\s+account_number/i)
    assert.doesNotMatch(sql, /locked_account_number/)
  })

  it("allows account_name and account_size-only trade updates on view-only accounts", () => {
    const sql = fs.readFileSync(migrationPath, "utf8")
    assert.match(sql, /account_name.*account_size/s)
    assert.match(sql, /to_jsonb\(old\) - 'account_name' - 'account_size'/)
  })

  it("restores product events ingest EXECUTE for authenticated", () => {
    const sql = fs.readFileSync(migrationPath, "utf8")
    const denyBlock =
      sql.match(
        /create or replace function public\.entitlement_phase1_function_authenticated_denied[\s\S]*?\$\$;/i
      )?.[0] ?? ""
    assert.doesNotMatch(denyBlock, /rpc_v1_product_events_ingest/)
    assert.match(
      sql,
      /grant execute on function public\.rpc_v1_product_events_ingest\(jsonb\) to authenticated/i
    )
  })
})