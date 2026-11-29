import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

const root = join(import.meta.dirname, "..", "..")

describe("feed rotating rank migrations", () => {
  it("does not modify rpc_v1_feed_bootstrap", () => {
    const sql = readFileSync(
      join(root, "supabase/migrations/20261126003000_rpc_v2_feed_bootstrap.sql"),
      "utf8"
    )
    assert.match(sql, /execute dst;/)
    assert.doesNotMatch(sql, /create or replace function public\.rpc_v1_feed_bootstrap/i)
    assert.match(sql, /rpc_v2_feed_bootstrap/)
    assert.match(sql, /rpc_v1_feed_bootstrap \(4-arg\) was not found/)
    assert.match(sql, /_feed_rotating_v2_install_from_v1/)
    assert.match(sql, /pronargs = 7/)
    assert.match(sql, /FUNCTION\\s\+public\\.rpc_v1_feed_bootstrap/)
    assert.match(sql, /_v2_feed_effective_impressed_at|p_scan_cursor/)
  })

  it("defines impressions + record RPC + select own", () => {
    const sql = readFileSync(
      join(
        root,
        "supabase/migrations/20261126001500_feed_content_impressions.sql"
      ),
      "utf8"
    )
    assert.match(sql, /feed_content_impressions/)
    assert.match(sql, /rpc_v1_feed_record_impressions/)
    assert.match(sql, /enable row level security/)
    assert.match(sql, /feed_content_impressions_select_own/)
    assert.match(sql, /batch_too_large/)
  })

  it("repeat-exposure migration extends score and patches v2 pool", () => {
    const sql = readFileSync(
      join(
        root,
        "supabase/migrations/20261129130000_feed_rotating_rank_repeat_exposure.sql"
      ),
      "utf8"
    )
    assert.match(sql, /p_impression_count/)
    assert.match(sql, /feed_rotating_rank_repeat_exposure_v3/)
    assert.match(sql, /feed_rank_impression_snapshots/)
    assert.match(sql, /_v2_feed_rank_impression_count/)
    assert.match(sql, /_v2_feed_purge_rank_impression_snapshots/)
    assert.match(sql, /rank_impression_snapshot_viewer_mismatch/)
    assert.match(
      sql,
      /revoke insert, update, delete on table public\.feed_rank_impression_snapshots from authenticated/
    )
    assert.match(
      sql,
      /revoke insert, update, delete on table public\.feed_rank_impression_snapshots from anon/
    )
    assert.match(
      sql,
      /grant execute on function public\._v2_feed_rank_impression_count\([\s\S]*\) to anon/
    )
    assert.match(sql, /_patch_v2_feed_rank_repeat_exposure/)
    assert.doesNotMatch(sql, /create or replace function public\._v2_feed_impression_count_at_rank/)
    assert.doesNotMatch(sql, /recency_scale|p_impression_count integer default/)
    assert.doesNotMatch(sql, /create or replace function public\.rpc_v1_feed_bootstrap/i)
  })

  it("v2 bootstrap volatility fix is PostgREST-only (no ranking body change)", () => {
    const sql = readFileSync(
      join(
        root,
        "supabase/migrations/20261129140000_feed_v2_bootstrap_volatile_for_snapshots.sql"
      ),
      "utf8"
    )
    assert.match(sql, /alter function public\.rpc_v2_feed_bootstrap/)
    assert.match(sql, /\)\s*volatile/i)
    assert.match(sql, /notify pgrst, 'reload schema'/)
    assert.match(sql, /feed_rotating_rank_repeat_exposure_v3/)
    assert.doesNotMatch(sql, /create or replace function public\._v2_feed_score/)
    assert.doesNotMatch(sql, /repeat_penalty/)
  })

  it("hardening migration purges orphans and rebuilds v2", () => {
    const sql = readFileSync(
      join(
        root,
        "supabase/migrations/20261126010000_feed_rotating_rank_v2_hardening.sql"
      ),
      "utf8"
    )
    assert.match(sql, /feed_impressions_purge_post/)
    assert.match(sql, /_v2_feed_effective_impressed_at/)
    assert.match(sql, /drop function if exists public\.rpc_v2_feed_bootstrap/)
    assert.match(sql, /_feed_rotating_v2_install_from_v1/)
  })
})