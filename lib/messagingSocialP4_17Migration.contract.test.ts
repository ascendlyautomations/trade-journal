import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { describe, it } from "node:test"

const root = process.cwd()
const helpersSql = fs.readFileSync(
  path.join(
    root,
    "supabase/migrations/20261217120002_messaging_social_p4_17_realtime_topic_helpers.sql"
  ),
  "utf8"
)
const rollbackSql = fs.readFileSync(
  path.join(
    root,
    "supabase/migrations/rollbacks/20261217120002_messaging_social_p4_17_realtime_topic_helpers_rollback.sql"
  ),
  "utf8"
)
const combinedSql = fs.readFileSync(
  path.join(
    root,
    "supabase/migrations/20261217120000_messaging_social_p4_11_17.sql"
  ),
  "utf8"
)
const p411Sql = fs.readFileSync(
  path.join(
    root,
    "supabase/migrations/20261217120001_messaging_social_p4_11_rooms_select_invite.sql"
  ),
  "utf8"
)
const manualPolicies = fs.readFileSync(
  path.join(root, "supabase/staging/manual/P4-17_REALTIME_MESSAGES_MANUAL_APPLY.sql"),
  "utf8"
)

describe("P4-17 realtime topic helpers migration (20261217120002)", () => {
  it("defines both topic parser functions with security definer and restricted search_path", () => {
    assert.match(helpersSql, /realtime_dm_conversation_id_from_topic/)
    assert.match(helpersSql, /realtime_typing_room_id_from_topic/)
    assert.match(helpersSql, /security definer/)
    assert.match(helpersSql, /set search_path = public, pg_temp/)
  })

  it("grants execute to authenticated only", () => {
    assert.match(helpersSql, /revoke all on function public\.realtime_dm_conversation_id_from_topic/)
    assert.match(helpersSql, /grant execute on function public\.realtime_dm_conversation_id_from_topic\(text\) to authenticated/)
    assert.match(helpersSql, /grant execute on function public\.realtime_typing_room_id_from_topic\(text\) to authenticated/)
  })

  it("does not alter rooms policies or realtime.messages DDL (hosted manual step)", () => {
    assert.doesNotMatch(helpersSql, /rooms_select_invite/)
    assert.doesNotMatch(helpersSql, /alter table if exists realtime\.messages/)
    assert.doesNotMatch(helpersSql, /create policy[\s\S]*on realtime\.messages/)
  })

  it("helper bodies match the combined migration extractor (idempotent re-apply safe)", () => {
    const extractBlock = (sql: string, fn: string) => {
      const re = new RegExp(
        `create or replace function public\\.${fn}[\\s\\S]*?\\$\\$;`,
        "i"
      )
      const m = sql.match(re)
      assert.ok(m, `missing ${fn}`)
      return m[0].replace(/\s+/g, " ").trim()
    }
    assert.equal(
      extractBlock(helpersSql, "realtime_dm_conversation_id_from_topic"),
      extractBlock(combinedSql, "realtime_dm_conversation_id_from_topic")
    )
    assert.equal(
      extractBlock(helpersSql, "realtime_typing_room_id_from_topic"),
      extractBlock(combinedSql, "realtime_typing_room_id_from_topic")
    )
  })

  it("manual policy script references the same helpers and membership RPCs", () => {
    assert.match(manualPolicies, /realtime_dm_conversation_id_from_topic/)
    assert.match(manualPolicies, /realtime_typing_room_id_from_topic/)
    assert.match(manualPolicies, /is_conversation_participant_secure/)
    assert.match(manualPolicies, /is_active_room_member/)
  })

  it("P4-11 split file remains independent of 17120002", () => {
    assert.match(p411Sql, /rooms_select_invite/)
    assert.doesNotMatch(p411Sql, /realtime_dm_conversation_id_from_topic/)
  })

  it("rollback drops helper functions only", () => {
    assert.match(rollbackSql, /drop function if exists public\.realtime_dm_conversation_id_from_topic/)
    assert.match(rollbackSql, /drop function if exists public\.realtime_typing_room_id_from_topic/)
    assert.doesNotMatch(rollbackSql, /drop policy/)
    assert.doesNotMatch(rollbackSql, /alter table if exists realtime\.messages/)
  })
})