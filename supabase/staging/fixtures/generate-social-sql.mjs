import { WP000E_SEED_NAMESPACE } from "./identities.mjs"
import { deterministicUuid } from "./deterministic.mjs"

function sqlStr(s) {
  return `'${String(s).replace(/'/g, "''")}'`
}

/** Cross-user social graph between fixture personas. */
export function buildSocialSql(idsByRole) {
  const NS = WP000E_SEED_NAMESPACE
  const primary = idsByRole.primary_pro
  const secondary = idsByRole.secondary_pro
  const free = idsByRole.free_trader
  const priv = idsByRole.private_trader
  const convDm = deterministicUuid("social:dm:primary-secondary")
  const convGroup = deterministicUuid("social:group:fixture")
  const msg1 = deterministicUuid("social:dm:msg:1")
  const msg2 = deterministicUuid("social:dm:msg:2")

  return `-- WP-000E social fixtures (${NS})
BEGIN;
SET LOCAL session_replication_role = replica;
INSERT INTO public.followers (follower_id, following_id)
VALUES
  (${sqlStr(secondary)}::uuid, ${sqlStr(primary)}::uuid),
  (${sqlStr(free)}::uuid, ${sqlStr(primary)}::uuid),
  (${sqlStr(primary)}::uuid, ${sqlStr(secondary)}::uuid)
ON CONFLICT DO NOTHING;

INSERT INTO public.conversations (id, is_group, name, last_message, last_message_at, created_at)
VALUES
  (${sqlStr(convDm)}::uuid, false, null, '[${NS}] Hey from secondary', '2025-11-05T15:00:00Z', '2025-11-05T14:55:00Z'),
  (${sqlStr(convGroup)}::uuid, true, 'WP-000E Fixture Group', '[${NS}] Group hello', '2025-11-06T16:00:00Z', '2025-11-06T15:30:00Z')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.conversation_participants (id, conversation_id, user_id, joined_at)
VALUES
  (${sqlStr(deterministicUuid("social:part:dm:primary"))}::uuid, ${sqlStr(convDm)}::uuid, ${sqlStr(primary)}::uuid, '2025-11-05T14:55:00Z'),
  (${sqlStr(deterministicUuid("social:part:dm:secondary"))}::uuid, ${sqlStr(convDm)}::uuid, ${sqlStr(secondary)}::uuid, '2025-11-05T14:55:00Z'),
  (${sqlStr(deterministicUuid("social:part:grp:primary"))}::uuid, ${sqlStr(convGroup)}::uuid, ${sqlStr(primary)}::uuid, '2025-11-06T15:30:00Z'),
  (${sqlStr(deterministicUuid("social:part:grp:secondary"))}::uuid, ${sqlStr(convGroup)}::uuid, ${sqlStr(secondary)}::uuid, '2025-11-06T15:30:00Z'),
  (${sqlStr(deterministicUuid("social:part:grp:free"))}::uuid, ${sqlStr(convGroup)}::uuid, ${sqlStr(free)}::uuid, '2025-11-06T15:30:00Z')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.direct_messages (
  id, conversation_id, sender_id, recipient_id, content, is_read, created_at
)
VALUES
  (${sqlStr(msg1)}::uuid, ${sqlStr(convDm)}::uuid, ${sqlStr(secondary)}::uuid, ${sqlStr(primary)}::uuid, '[${NS}] DM unread for primary', false, '2025-11-05T15:00:00Z'),
  (${sqlStr(msg2)}::uuid, ${sqlStr(convDm)}::uuid, ${sqlStr(primary)}::uuid, ${sqlStr(secondary)}::uuid, '[${NS}] Reply from primary', true, '2025-11-05T15:05:00Z')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.notifications (
  id, user_id, sender_id, type, message, read, created_at
)
VALUES
  (${sqlStr(deterministicUuid("social:notif:1"))}::uuid, ${sqlStr(primary)}::uuid, ${sqlStr(free)}::uuid, 'follow', '[${NS}] Free trader followed you', false, '2025-11-04T12:00:00Z')
ON CONFLICT (id) DO NOTHING;

-- Private profile: secondary is NOT following private_trader (RLS negative test via app)
SET LOCAL session_replication_role = DEFAULT;
COMMIT;
`
}