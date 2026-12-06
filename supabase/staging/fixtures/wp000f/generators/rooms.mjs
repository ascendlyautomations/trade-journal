import { deterministicUuid, fingerprint } from "../deterministic.mjs"
import { WP000F_SEED_NAMESPACE } from "../namespace.mjs"
import {
  replicationEpilogue,
  replicationPreamble,
  sqlBool,
  sqlStr,
} from "../sql-helpers.mjs"

/**
 * C2 communication fixtures — public open + private approval rooms.
 * @param {Record<string, string>} idsByRole
 */
export function buildRoomsSql(idsByRole) {
  const NS = WP000F_SEED_NAMESPACE
  const primary = idsByRole.primary_pro
  const secondary = idsByRole.secondary_pro
  const free = idsByRole.free_trader
  const trial = idsByRole.trial_trader
  const expired = idsByRole.expired_trader

  const publicRoomId = deterministicUuid("room:c2_public_open")
  const privateRoomId = deterministicUuid("room:c2_private_approval")
  const publicOwner = secondary
  const privateOwner = primary
  const publicGeneralId = deterministicUuid("room:c2_public:section:general")
  const publicAlertsId = deterministicUuid("room:c2_public:section:alerts")
  const privateGeneralId = deterministicUuid("room:c2_private:section:general")

  const privateAnchorMsgId = deterministicUuid("room:c2_private:msg:anchor")
  const publicVisitorMsgId = deterministicUuid("room:c2_public:msg:visitor_test")

  const modTagId = deterministicUuid("room:c2_public:tag:moderator")
  const lines = []
  lines.push(replicationPreamble(`WP000F trade rooms (${NS})`))

  lines.push(`INSERT INTO public.rooms (
  id, name, description, owner_user_id, slug, show_on_profile, is_private, join_policy,
  rules, category, room_kind, members_can_message, members_can_share_trades, members_can_share_media
) VALUES
(
  ${sqlStr(publicRoomId)}::uuid,
  ${sqlStr(`[${NS}] C2 Public Open`)},
  ${sqlStr(`[${NS}] Public open-join room for RTV`)},
  ${sqlStr(publicOwner)}::uuid,
  ${sqlStr(`wp000f-c2-public-open`)},
  true, false, 'open',
  ${sqlStr(`[${NS}] Be respectful.`)},
  'general', 'community', true, true, true
),
(
  ${sqlStr(privateRoomId)}::uuid,
  ${sqlStr(`[${NS}] C2 Private Approval`)},
  ${sqlStr(`[${NS}] Private room — membership approval required`)},
  ${sqlStr(privateOwner)}::uuid,
  ${sqlStr(`wp000f-c2-private-approval`)},
  true, true, 'approval',
  ${sqlStr(`[${NS}] Private rules`)},
  'general', 'community', true, true, true
)
ON CONFLICT (id) DO NOTHING;`)

  lines.push(`INSERT INTO public.room_sections (id, room_id, name, position, allow_members_chat)
VALUES
  (${sqlStr(publicGeneralId)}::uuid, ${sqlStr(publicRoomId)}::uuid, 'General', 1, true),
  (${sqlStr(publicAlertsId)}::uuid, ${sqlStr(publicRoomId)}::uuid, 'Alerts', 2, true),
  (${sqlStr(privateGeneralId)}::uuid, ${sqlStr(privateRoomId)}::uuid, 'General', 1, true)
ON CONFLICT (id) DO NOTHING;`)

  const memberRows = [
    [deterministicUuid("room:c2_public:member:owner"), publicRoomId, publicOwner, null, null],
    [deterministicUuid("room:c2_public:member:primary"), publicRoomId, primary, null, null],
    [deterministicUuid("room:c2_public:member:free"), publicRoomId, free, null, null],
    [
      deterministicUuid("room:c2_public:member:expired_removed"),
      publicRoomId,
      expired,
      "2025-10-01T12:00:00Z",
      "2025-10-01T12:00:00Z",
    ],
    [deterministicUuid("room:c2_private:member:owner"), privateRoomId, privateOwner, null, null],
  ]

  lines.push(`INSERT INTO public.room_members (
  id, room_id, user_id, notification_enabled, left_at, owner_removed_at
) VALUES`)
  lines.push(
    memberRows
      .map(
        ([id, roomId, uid, leftAt, ownerRemoved]) =>
          `(${sqlStr(id)}::uuid, ${sqlStr(roomId)}::uuid, ${sqlStr(uid)}::uuid, true, ${leftAt ? sqlStr(leftAt) : "null"}::timestamptz, ${ownerRemoved ? sqlStr(ownerRemoved) : "null"}::timestamptz)`
      )
      .join(",\n")
  )
  lines.push(`ON CONFLICT (id) DO NOTHING;`)

  lines.push(`INSERT INTO public.room_member_tags (id, room_id, name, color_key, is_preset, created_by)
VALUES (${sqlStr(modTagId)}::uuid, ${sqlStr(publicRoomId)}::uuid, 'Moderator', 'purple', true, ${sqlStr(publicOwner)}::uuid)
ON CONFLICT (id) DO NOTHING;`)

  lines.push(`INSERT INTO public.room_member_tag_assignments (room_id, user_id, tag_id)
VALUES (${sqlStr(publicRoomId)}::uuid, ${sqlStr(primary)}::uuid, ${sqlStr(modTagId)}::uuid)
ON CONFLICT DO NOTHING;`)

  lines.push(`INSERT INTO public.room_join_requests (id, room_id, user_id, status, created_at)
VALUES
  (${sqlStr(deterministicUuid("room:c2_public:join:trial"))}::uuid, ${sqlStr(publicRoomId)}::uuid, ${sqlStr(trial)}::uuid, 'pending', '2025-11-10T10:00:00Z'),
  (${sqlStr(deterministicUuid("room:c2_private:join:secondary"))}::uuid, ${sqlStr(privateRoomId)}::uuid, ${sqlStr(secondary)}::uuid, 'pending', '2025-11-11T10:00:00Z')
ON CONFLICT (id) DO NOTHING;`)

  const banId = deterministicUuid("room:c2_public:ban:free")
  lines.push(`INSERT INTO public.room_bans (id, room_id, user_id, banned_by, created_at)
VALUES (${sqlStr(banId)}::uuid, ${sqlStr(publicRoomId)}::uuid, ${sqlStr(free)}::uuid, ${sqlStr(publicOwner)}::uuid, '2025-11-09T09:00:00Z')
ON CONFLICT (room_id, user_id) DO NOTHING;`)

  const msgValues = []
  for (let i = 0; i < 12; i++) {
    const id = deterministicUuid(`room:c2_public:general:msg:${i}`)
    const ts = `2025-11-12T${String(10 + (i % 8)).padStart(2, "0")}:${String(i).padStart(2, "0")}:00Z`
    msgValues.push(
      `(${sqlStr(id)}::uuid, ${sqlStr(publicRoomId)}::uuid, ${sqlStr(publicGeneralId)}::uuid, ${sqlStr(i % 2 === 0 ? publicOwner : primary)}::uuid, ${sqlStr(`[${NS}] public general #${i}`)}, 'text', ${sqlStr(ts)}::timestamptz, ${sqlBool(i === 0)})`
    )
  }
  msgValues.push(
    `(${sqlStr(publicVisitorMsgId)}::uuid, ${sqlStr(publicRoomId)}::uuid, ${sqlStr(publicGeneralId)}::uuid, ${sqlStr(publicOwner)}::uuid, ${sqlStr(`[${NS}] public visitor readable`)}, 'text', '2025-11-12T18:00:00Z'::timestamptz, false)`
  )
  for (let i = 0; i < 8; i++) {
    const id = deterministicUuid(`room:c2_public:alerts:msg:${i}`)
    msgValues.push(
      `(${sqlStr(id)}::uuid, ${sqlStr(publicRoomId)}::uuid, ${sqlStr(publicAlertsId)}::uuid, ${sqlStr(publicOwner)}::uuid, ${sqlStr(`[${NS}] alert #${i}`)}, 'text', '2025-11-13T11:${String(i).padStart(2, "0")}:00Z'::timestamptz, false)`
    )
  }
  for (let i = 0; i < 10; i++) {
    const id = i === 0 ? privateAnchorMsgId : deterministicUuid(`room:c2_private:msg:${i}`)
    msgValues.push(
      `(${sqlStr(id)}::uuid, ${sqlStr(privateRoomId)}::uuid, ${sqlStr(privateGeneralId)}::uuid, ${sqlStr(privateOwner)}::uuid, ${sqlStr(`[${NS}] private #${i}`)}, 'text', '2025-11-14T10:${String(i).padStart(2, "0")}:00Z'::timestamptz, ${sqlBool(i === 2)})`
    )
  }

  lines.push(`INSERT INTO public.room_messages (
  id, room_id, section_id, user_id, content, type, created_at, pinned
) VALUES
${msgValues.join(",\n")}
ON CONFLICT (id) DO NOTHING;`)

  lines.push(replicationEpilogue())

  const meta = {
    public_room_id: publicRoomId,
    private_room_id: privateRoomId,
    authorization: {
      private_room_anchor_message_id: privateAnchorMsgId,
      public_room_open_join_message_id: publicVisitorMsgId,
      private_room_nonmember_role: "secondary_pro",
      public_room_owner_role: "secondary_pro",
      private_room_owner_role: "primary_pro",
      banned_in_public_room_role: "free_trader",
      removed_member_role: "expired_trader",
      pending_join_public_role: "trial_trader",
    },
    row_estimates: {
      rooms: 2,
      sections: 3,
      members: memberRows.length,
      messages: msgValues.length,
      join_requests: 2,
      room_bans: 1,
    },
    fingerprint_prefix: fingerprint(""),
  }

  return { sql: lines.join("\n"), meta }
}