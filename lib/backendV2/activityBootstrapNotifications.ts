import type { SupabaseClient } from "@supabase/supabase-js"
import type { NotificationRecord } from "@/lib/notificationsDisplay"
import { NOTIFICATION_INBOX_TYPES } from "@/lib/notificationEngagementTypes"
import { isBackendV2Enabled } from "./flags.ts"
import {
  loadActivityBootstrapForUser,
  ACTIVITY_BOOTSTRAP_DEFAULT_LIMIT,
} from "./activityBootstrapRepository.ts"
import type { ActivityNotificationListFilter } from "./activityBootstrapFilters.ts"
import type { AuthorCardV1 } from "./contracts.ts"

const INBOX_TYPE_SET = new Set<string>(NOTIFICATION_INBOX_TYPES)
const MAX_RPC_NOTIFICATION_PAGES = 25

function asBoolRead(value: unknown): boolean {
  if (typeof value === "boolean") return value
  if (value === "read") return true
  return value === true || value === "t" || value === 1
}

export function mapActivityNotificationRow(
  row: Record<string, unknown>
): NotificationRecord | null {
  const id = row.id != null ? String(row.id) : ""
  const type = row.type != null ? String(row.type) : ""
  if (!id || !type || !INBOX_TYPE_SET.has(type)) return null
  return {
    id,
    user_id: row.user_id != null ? String(row.user_id) : "",
    sender_id:
      row.sender_id != null ? String(row.sender_id) : (row.actor_id as string) ?? null,
    type,
    post_id: (row.post_id as string) ?? null,
    trade_id: (row.trade_id as string) ?? null,
    profile_post_id: (row.profile_post_id as string) ?? null,
    achievement_post_id: (row.achievement_post_id as string) ?? null,
    reel_id: (row.reel_id as string) ?? null,
    story_id: (row.story_id as string) ?? null,
    comment_id: (row.comment_id as string) ?? null,
    room_id: (row.room_id as string) ?? null,
    content: (row.content as string) ?? null,
    read: asBoolRead(row.read ?? row.read_at != null),
    created_at:
      (row.created_at as string) ??
      (row.created_at_iso as string) ??
      new Date(0).toISOString(),
  }
}

export function mapActivityActorsToSenders(
  actors: Record<string, AuthorCardV1>
): Record<string, { id: string; username: string | null; name: string | null; avatar_url: string | null }> {
  const out: Record<
    string,
    { id: string; username: string | null; name: string | null; avatar_url: string | null }
  > = {}
  for (const [id, card] of Object.entries(actors)) {
    out[id] = {
      id,
      username: card.username ?? null,
      name: card.display_name ?? card.username ?? null,
      avatar_url: card.avatar_url ?? null,
    }
  }
  return out
}

export type ActivityNotificationsLoadResult = {
  notifications: NotificationRecord[]
  sendersById: Record<
    string,
    { id: string; username: string | null; name: string | null; avatar_url: string | null }
  >
  source: "rpc" | "legacy" | "cache"
  rpcRequestCount: number
}

export async function loadInboxNotificationsForUser(
  client: SupabaseClient,
  userId: string,
  options?: {
    force?: boolean
    filter?: ActivityNotificationListFilter
  }
): Promise<ActivityNotificationsLoadResult> {
  if (!isBackendV2Enabled("activity")) {
    const single = await loadActivityBootstrapForUser(client, userId, {
      force: options?.force,
      filter: options?.filter,
    })
    const notifications = single.bootstrap.data.notifications
      .map((row) => mapActivityNotificationRow(row as Record<string, unknown>))
      .filter((row): row is NotificationRecord => row != null)
    return {
      notifications,
      sendersById: mapActivityActorsToSenders(single.bootstrap.data.actors),
      source: single.source,
      rpcRequestCount: single.rpcRequestCount,
    }
  }

  let cursor: string | null = null
  let rpcRequestCount = 0
  let source: ActivityNotificationsLoadResult["source"] = "rpc"
  const notifications: NotificationRecord[] = []
  const actors: Record<string, AuthorCardV1> = {}

  for (let page = 0; page < MAX_RPC_NOTIFICATION_PAGES; page += 1) {
    const result = await loadActivityBootstrapForUser(client, userId, {
      cursor,
      limit: ACTIVITY_BOOTSTRAP_DEFAULT_LIMIT,
      filter: options?.filter,
      force: options?.force && page === 0,
    })
    rpcRequestCount += result.rpcRequestCount
    source = result.source
    Object.assign(actors, result.bootstrap.data.actors)

    for (const raw of result.bootstrap.data.notifications) {
      const mapped = mapActivityNotificationRow(raw as Record<string, unknown>)
      if (mapped) notifications.push(mapped)
    }

    const next = result.bootstrap.data.next_cursor
    if (typeof next !== "string" || !next.trim()) break
    cursor = next
    if (result.source === "legacy") break
  }

  const seen = new Set<string>()
  const deduped = notifications.filter((row) => {
    if (seen.has(row.id)) return false
    seen.add(row.id)
    return true
  })

  deduped.sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  )

  return {
    notifications: deduped,
    sendersById: mapActivityActorsToSenders(actors),
    source,
    rpcRequestCount,
  }
}