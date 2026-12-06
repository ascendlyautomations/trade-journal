import { deterministicUuid } from "../deterministic.mjs"
import { WP000F_SEED_NAMESPACE } from "../namespace.mjs"
import {
  replicationEpilogue,
  replicationPreamble,
  sqlBool,
  sqlStr,
} from "../sql-helpers.mjs"

/** Extended DM/group histories + member preferences (does not replace wp000e base conversations). */
export function buildMessagingSql(idsByRole) {
  const NS = WP000F_SEED_NAMESPACE
  const primary = idsByRole.primary_pro
  const secondary = idsByRole.secondary_pro
  const free = idsByRole.free_trader
  const privateTrader = idsByRole.private_trader

  const dmConv = deterministicUuid("msg:dm:primary-secondary:extended")
  const groupConv = deterministicUuid("msg:group:three:extended")
  const nonpartConv = deterministicUuid("msg:group:private-only")

  const lines = []
  lines.push(replicationPreamble(`WP000F messaging (${NS})`))

  lines.push(`INSERT INTO public.conversations (id, is_group, name, last_message, last_message_at, created_at)
VALUES
  (${sqlStr(dmConv)}::uuid, false, null, ${sqlStr(`[${NS}] DM page tail`)}, '2025-11-20T20:00:00Z', '2025-11-15T12:00:00Z'),
  (${sqlStr(groupConv)}::uuid, true, ${sqlStr(`[${NS}] Fixture Trio`)}, ${sqlStr(`[${NS}] group tail`)}, '2025-11-21T21:00:00Z', '2025-11-15T13:00:00Z'),
  (${sqlStr(nonpartConv)}::uuid, true, ${sqlStr(`[${NS}] Private trader only`)}, ${sqlStr(`[${NS}] isolated`)}, '2025-11-19T19:00:00Z', '2025-11-19T18:00:00Z')
ON CONFLICT (id) DO NOTHING;`)

  lines.push(`INSERT INTO public.conversation_participants (id, conversation_id, user_id, joined_at)
VALUES
  (${sqlStr(deterministicUuid("msg:part:dm:p"))}::uuid, ${sqlStr(dmConv)}::uuid, ${sqlStr(primary)}::uuid, '2025-11-15T12:00:00Z'),
  (${sqlStr(deterministicUuid("msg:part:dm:s"))}::uuid, ${sqlStr(dmConv)}::uuid, ${sqlStr(secondary)}::uuid, '2025-11-15T12:00:00Z'),
  (${sqlStr(deterministicUuid("msg:part:grp:p"))}::uuid, ${sqlStr(groupConv)}::uuid, ${sqlStr(primary)}::uuid, '2025-11-15T13:00:00Z'),
  (${sqlStr(deterministicUuid("msg:part:grp:s"))}::uuid, ${sqlStr(groupConv)}::uuid, ${sqlStr(secondary)}::uuid, '2025-11-15T13:00:00Z'),
  (${sqlStr(deterministicUuid("msg:part:grp:f"))}::uuid, ${sqlStr(groupConv)}::uuid, ${sqlStr(free)}::uuid, '2025-11-15T13:00:00Z'),
  (${sqlStr(deterministicUuid("msg:part:iso:priv"))}::uuid, ${sqlStr(nonpartConv)}::uuid, ${sqlStr(privateTrader)}::uuid, '2025-11-19T18:00:00Z')
ON CONFLICT (id) DO NOTHING;`)

  const dmMsgs = []
  for (let i = 0; i < 24; i++) {
    const id = deterministicUuid(`msg:dm:extended:${i}`)
    const sender = i % 2 === 0 ? secondary : primary
    const recipient = sender === primary ? secondary : primary
    const read = i < 20
    dmMsgs.push(
      `(${sqlStr(id)}::uuid, ${sqlStr(dmConv)}::uuid, ${sqlStr(sender)}::uuid, ${sqlStr(recipient)}::uuid, ${sqlStr(`[${NS}] dm ${i}`)}, ${sqlBool(read)}, '2025-11-${15 + Math.floor(i / 8)}T${String(8 + (i % 8)).padStart(2, "0")}:00:00Z')`
    )
  }
  lines.push(`INSERT INTO public.direct_messages (id, conversation_id, sender_id, recipient_id, content, is_read, created_at)
VALUES ${dmMsgs.join(",\n")}
ON CONFLICT (id) DO NOTHING;`)

  const grpMsgs = []
  for (let i = 0; i < 18; i++) {
    const id = deterministicUuid(`msg:group:extended:${i}`)
    const sender = [primary, secondary, free][i % 3]
    grpMsgs.push(
      `(${sqlStr(id)}::uuid, ${sqlStr(groupConv)}::uuid, ${sqlStr(sender)}::uuid, null, ${sqlStr(`[${NS}] group ${i}`)}, ${sqlBool(i < 14)}, '2025-11-16T${String(10 + (i % 6)).padStart(2, "0")}:00:00Z')`
    )
  }
  lines.push(`INSERT INTO public.direct_messages (id, conversation_id, sender_id, recipient_id, content, is_read, created_at)
VALUES ${grpMsgs.join(",\n")}
ON CONFLICT (id) DO NOTHING;`)

  lines.push(`INSERT INTO public.conversation_member_preferences (user_id, conversation_id, notifications_enabled, last_read_at, last_read_message_id)
VALUES
  (${sqlStr(primary)}::uuid, ${sqlStr(dmConv)}::uuid, true, '2025-11-18T08:00:00Z', ${sqlStr(deterministicUuid("msg:dm:extended:18"))}::uuid),
  (${sqlStr(secondary)}::uuid, ${sqlStr(dmConv)}::uuid, false, '2025-11-17T08:00:00Z', ${sqlStr(deterministicUuid("msg:dm:extended:16"))}::uuid),
  (${sqlStr(free)}::uuid, ${sqlStr(groupConv)}::uuid, true, null, null)
ON CONFLICT (user_id, conversation_id) DO UPDATE SET
  notifications_enabled = EXCLUDED.notifications_enabled,
  last_read_at = EXCLUDED.last_read_at,
  last_read_message_id = EXCLUDED.last_read_message_id;`)

  lines.push(replicationEpilogue())

  return {
    sql: lines.join("\n"),
    meta: {
      dm_conversation_id: dmConv,
      group_conversation_id: groupConv,
      nonparticipant_probe_conversation_id: nonpartConv,
      nonparticipant_role: "free_trader",
      dm_message_count: dmMsgs.length,
    },
  }
}