import type { SupabaseClient } from "@supabase/supabase-js"
import {
  getDemoFollowersModalUsers,
  getDemoFollowingModalUsers,
  isDemoProfileId,
} from "@/lib/demo/demoProfile"
import { isDemoModeActive } from "@/lib/demo/demoMode"

export const FOLLOW_LIST_PAGE_SIZE = 10

export type FollowListKind = "followers" | "following"

export type FollowListUser = {
  id: string
  username: string | null
  avatar_url: string | null
  name: string | null
  is_private?: boolean | null
}

export type FollowListPageResult = {
  users: FollowListUser[]
  /** Next offset for the subsequent page request. */
  nextOffset: number
  hasMore: boolean
}

type FollowListCacheEntry = {
  users: FollowListUser[]
  nextOffset: number
  hasMore: boolean
}

const followListCache = new Map<string, FollowListCacheEntry>()

export function followListCacheKey(
  profileId: string,
  kind: FollowListKind
): string {
  return `${profileId}:${kind}`
}

export function getFollowListCache(
  profileId: string,
  kind: FollowListKind
): FollowListCacheEntry | null {
  return followListCache.get(followListCacheKey(profileId, kind)) ?? null
}

export function setFollowListCache(
  profileId: string,
  kind: FollowListKind,
  entry: FollowListCacheEntry
): void {
  followListCache.set(followListCacheKey(profileId, kind), entry)
}

/** Drop cached pages after profile change or follow/unfollow. */
export function invalidateFollowListCache(profileId?: string): void {
  if (!profileId) {
    followListCache.clear()
    return
  }
  followListCache.delete(followListCacheKey(profileId, "followers"))
  followListCache.delete(followListCacheKey(profileId, "following"))
}

function mapProfilesById(
  ids: string[],
  profiles: FollowListUser[] | null | undefined
): FollowListUser[] {
  const byId = new Map(
    (profiles ?? []).map((row) => [String(row.id), row] as const)
  )
  const users: FollowListUser[] = []
  for (const id of ids) {
    const row = byId.get(String(id))
    if (row) users.push(row)
  }
  return users
}

function sliceDemoUsers(
  all: FollowListUser[],
  offset: number,
  pageSize: number
): FollowListPageResult {
  const users = all.slice(offset, offset + pageSize)
  const nextOffset = offset + users.length
  return {
    users,
    nextOffset,
    hasMore: nextOffset < all.length,
  }
}

/**
 * Fetches one page of follower/following profiles for a user.
 * Ordered by relationship `created_at` descending for stable pagination.
 */
export async function fetchFollowListPage(
  supabase: SupabaseClient,
  profileId: string,
  kind: FollowListKind,
  offset: number,
  pageSize: number = FOLLOW_LIST_PAGE_SIZE
): Promise<FollowListPageResult> {
  if (isDemoModeActive() && isDemoProfileId(profileId)) {
    const all =
      kind === "followers"
        ? getDemoFollowersModalUsers(profileId)
        : getDemoFollowingModalUsers(profileId)
    return sliceDemoUsers(all, offset, pageSize)
  }

  if (kind === "followers") {
    const { data: rows, error } = await supabase
      .from("followers")
      .select("follower_id, created_at")
      .eq("following_id", profileId)
      .order("created_at", { ascending: false })
      .range(offset, offset + pageSize - 1)

    if (error) throw error

    const ids = [
      ...new Set(
        (rows ?? [])
          .map((row) => row.follower_id)
          .filter((id): id is string => Boolean(id))
      ),
    ]

    if (ids.length === 0) {
      return { users: [], nextOffset: offset, hasMore: false }
    }

    const { data: profiles, error: profileError } = await supabase
      .from("profiles")
      .select("id, username, avatar_url, name, is_private")
      .in("id", ids)

    if (profileError) throw profileError

    return {
      users: mapProfilesById(ids, profiles as FollowListUser[]),
      nextOffset: offset + (rows?.length ?? 0),
      hasMore: (rows?.length ?? 0) === pageSize,
    }
  }

  const { data: rows, error } = await supabase
    .from("followers")
    .select("following_id, created_at")
    .eq("follower_id", profileId)
    .order("created_at", { ascending: false })
    .range(offset, offset + pageSize - 1)

  if (error) throw error

  const ids = [
    ...new Set(
      (rows ?? [])
        .map((row) => row.following_id)
        .filter((id): id is string => Boolean(id))
    ),
  ]

  if (ids.length === 0) {
    return { users: [], nextOffset: offset, hasMore: false }
  }

  const { data: profiles, error: profileError } = await supabase
    .from("profiles")
    .select("id, username, avatar_url, name, is_private")
    .in("id", ids)

  if (profileError) throw profileError

  return {
    users: mapProfilesById(ids, profiles as FollowListUser[]),
    nextOffset: offset + (rows?.length ?? 0),
    hasMore: (rows?.length ?? 0) === pageSize,
  }
}

export function filterFollowListUsers(
  users: FollowListUser[],
  query: string
): FollowListUser[] {
  const q = query.trim().toLowerCase()
  if (!q) return users
  return users.filter((user) => {
    const username = (user.username ?? "").toLowerCase()
    const name = (user.name ?? "").toLowerCase()
    return username.includes(q) || name.includes(q)
  })
}

/** Loads every accessible page for search (caller should guard list size). */
export async function fetchAllFollowListUsers(
  supabase: SupabaseClient,
  profileId: string,
  kind: FollowListKind,
  pageSize: number = FOLLOW_LIST_PAGE_SIZE
): Promise<FollowListUser[]> {
  const merged: FollowListUser[] = []
  let offset = 0
  let hasMore = true

  while (hasMore) {
    const page = await fetchFollowListPage(
      supabase,
      profileId,
      kind,
      offset,
      pageSize
    )
    for (const user of page.users) {
      if (!merged.some((row) => row.id === user.id)) {
        merged.push(user)
      }
    }
    hasMore = page.hasMore
    offset = page.nextOffset
    if (page.users.length === 0) break
  }

  return merged
}

const VIEWER_RELATION_CHUNK = 80

function chunkIds(ids: string[], size: number): string[][] {
  const chunks: string[][] = []
  for (let i = 0; i < ids.length; i += size) {
    chunks.push(ids.slice(i, i + size))
  }
  return chunks
}

/** Viewer → each target: following edge or pending request (for follow buttons in lists). */
export async function loadViewerFollowRelations(
  supabase: SupabaseClient,
  viewerId: string,
  targetIds: string[]
): Promise<{ followingIds: Set<string>; requestedIds: Set<string> }> {
  const followingIds = new Set<string>()
  const requestedIds = new Set<string>()
  const unique = [...new Set(targetIds)].filter(
    (id) => Boolean(id) && id !== viewerId
  )
  if (unique.length === 0) {
    return { followingIds, requestedIds }
  }

  for (const chunk of chunkIds(unique, VIEWER_RELATION_CHUNK)) {
    const [followRes, requestRes] = await Promise.all([
      supabase
        .from("followers")
        .select("following_id")
        .eq("follower_id", viewerId)
        .in("following_id", chunk),
      supabase
        .from("follow_requests")
        .select("target_id")
        .eq("requester_id", viewerId)
        .eq("status", "pending")
        .in("target_id", chunk),
    ])

    if (followRes.error) throw followRes.error
    if (requestRes.error) throw requestRes.error

    for (const row of followRes.data ?? []) {
      if (row.following_id) followingIds.add(String(row.following_id))
    }
    for (const row of requestRes.data ?? []) {
      if (row.target_id) requestedIds.add(String(row.target_id))
    }
  }

  return { followingIds, requestedIds }
}
