import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { describe, it } from "node:test"

const root = process.cwd()
const sql = fs.readFileSync(
  path.join(root, "supabase/migrations/20261215120000_messaging_social_security_phase4a.sql"),
  "utf8"
)

describe("messaging social phase 4a migration contract", () => {
  it("gates DM message-row RPC on conversation participants", () => {
    assert.match(sql, /rpc_v1_conversation_thread_message_row/)
    assert.match(sql, /is_conversation_participant_secure\s*\(/)
    assert.match(sql, /guest_session_is_read_only/)
  })

  it("canonicalizes room message-row RPC with membership or public open read", () => {
    assert.match(sql, /is_active_room_member\s*\(/)
    assert.match(sql, /can_read_trade_room_messages\s*\(/)
  })

  it("includes peer-scoped block RPC and channel/lobby split in DM message-row", () => {
    const follow = fs.readFileSync(
      path.join(root, "supabase/migrations/20261215130000_messaging_social_phase4a_channel_lobby_split.sql"),
      "utf8"
    )
    assert.match(sql, /users_have_active_block_with_peer/)
    assert.match(follow, /conversation_id is null/)
    assert.match(follow, /users_have_active_block/)
    assert.match(follow, /auth\.uid\(\) is distinct from p_user_a/)
  })

  it("includes dm push ledger and system message guard", () => {
    assert.match(sql, /dm_push_notify_ledger/)
    assert.match(sql, /messages_before_insert_system_guard/)
    assert.match(sql, /app\.allow_system_message/)
  })
})