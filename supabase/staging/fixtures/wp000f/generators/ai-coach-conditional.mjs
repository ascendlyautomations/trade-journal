import { deterministicUuid } from "../deterministic.mjs"
import { WP000F_SEED_NAMESPACE } from "../namespace.mjs"
import {
  replicationEpilogue,
  replicationPreamble,
  sqlStr,
} from "../sql-helpers.mjs"

/** Inserts only when ai_coach_* tables exist (forward migration batch C). */
export function buildAiCoachSql(idsByRole) {
  const NS = WP000F_SEED_NAMESPACE
  const primary = idsByRole.primary_pro
  const convId = deterministicUuid("ai:coach:general:primary")
  const msg1 = deterministicUuid("ai:coach:msg:1")
  const msg2 = deterministicUuid("ai:coach:msg:2")

  return {
    sql: `-- WP000F AI coach (${NS}) — conditional
DO $$
BEGIN
  IF to_regclass('public.ai_coach_conversations') IS NULL THEN
    RAISE NOTICE 'skip ai coach fixtures: tables missing';
    RETURN;
  END IF;
  SET LOCAL session_replication_role = replica;
  INSERT INTO public.ai_coach_conversations (id, user_id, kind, title, last_message_preview, last_message_at)
  VALUES (${sqlStr(convId)}::uuid, ${sqlStr(primary)}::uuid, 'general_trade', ${sqlStr(`[${NS}] General trade AI`)}, ${sqlStr(`[${NS}] mocked assistant reply`)}, '2025-11-22T12:00:00Z')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.ai_coach_messages (id, conversation_id, user_id, role, content, client_message_id)
  VALUES
    (${sqlStr(msg1)}::uuid, ${sqlStr(convId)}::uuid, ${sqlStr(primary)}::uuid, 'user', ${sqlStr(`[${NS}] user prompt stub`)}, ${sqlStr(deterministicUuid("ai:client:1"))}::uuid),
    (${sqlStr(msg2)}::uuid, ${sqlStr(convId)}::uuid, ${sqlStr(primary)}::uuid, 'assistant', ${sqlStr(`[${NS}] deterministic mock response — no OpenAI call`)}, null)
  ON CONFLICT (id) DO NOTHING;
  SET LOCAL session_replication_role = DEFAULT;
END $$;
`,
    meta: { conversation_id: convId, conditional: true },
  }
}