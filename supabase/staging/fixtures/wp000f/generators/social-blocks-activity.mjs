import { deterministicUuid } from "../deterministic.mjs"
import { WP000F_SEED_NAMESPACE } from "../namespace.mjs"
import {
  replicationEpilogue,
  replicationPreamble,
  sqlBool,
  sqlStr,
} from "../sql-helpers.mjs"

export function buildSocialBlocksActivitySql(idsByRole) {
  const NS = WP000F_SEED_NAMESPACE
  const primary = idsByRole.primary_pro
  const secondary = idsByRole.secondary_pro
  const free = idsByRole.free_trader

  const post1 = deterministicUuid("social:post:1")
  const reel1 = deterministicUuid("social:reel:1")

  const lines = []
  lines.push(replicationPreamble(`WP000F social + blocks + activity (${NS})`))

  lines.push(`INSERT INTO public.user_blocks (blocker_id, blocked_id)
VALUES (${sqlStr(secondary)}::uuid, ${sqlStr(free)}::uuid)
ON CONFLICT DO NOTHING;`)

  lines.push(`INSERT INTO public.profile_posts (id, user_id, content, created_at)
VALUES
  (${sqlStr(post1)}::uuid, ${sqlStr(primary)}::uuid, ${sqlStr(`[${NS}] profile post with media stub`)}, '2025-11-08T16:00:00Z'),
  (${sqlStr(deterministicUuid("social:post:2"))}::uuid, ${sqlStr(secondary)}::uuid, ${sqlStr(`[${NS}] secondary post`)}, '2025-11-07T15:00:00Z')
ON CONFLICT (id) DO NOTHING;`)

  lines.push(`INSERT INTO public.reels (id, user_id, caption, video_url, thumbnail_url, created_at, updated_at, visibility)
VALUES
  (${sqlStr(reel1)}::uuid, ${sqlStr(primary)}::uuid, ${sqlStr(`[${NS}] public clip`)}, ${sqlStr(`https://example.invalid/${NS}/reel1.mp4`)}, ${sqlStr(`https://example.invalid/${NS}/reel1.jpg`)}, '2025-11-09T17:00:00Z', '2025-11-09T17:00:00Z', 'public')
ON CONFLICT (id) DO NOTHING;`)

  const notifTypes = [
    ["trade_room_join_request", primary, secondary, false],
    ["like", primary, secondary, false],
    ["comment", primary, free, true],
    ["trade_room_join_request", primary, secondary, false],
    ["message", primary, secondary, true],
    ["achievement", secondary, primary, true],
  ]
  const notifSql = notifTypes.map(([type, user, sender, read], idx) => {
    const id = deterministicUuid(`social:notif:${idx}`)
    return `(${sqlStr(id)}::uuid, ${sqlStr(user)}::uuid, ${sqlStr(sender)}::uuid, ${sqlStr(type)}, ${sqlStr(`[${NS}] ${type} notification`)}, ${sqlBool(read)}, '2025-11-${10 + idx}T12:00:00Z')`
  })
  lines.push(`INSERT INTO public.notifications (id, user_id, sender_id, type, message, read, created_at)
VALUES ${notifSql.join(",\n")}
ON CONFLICT (id) DO NOTHING;`)

  lines.push(replicationEpilogue())

  return {
    sql: lines.join("\n"),
    meta: {
      blocked_relationship: { blocker: "secondary_pro", blocked: "free_trader" },
      sample_post_id: post1,
      sample_reel_id: reel1,
    },
  }
}