import type { SupabaseClient } from "@supabase/supabase-js"
import type { Achievement } from "@/lib/achievements"

export const PROFILE_PIN_LIMIT = 3

export type ProfilePinnedContentRow = {
  content_type: string
  content_id: string
  position: number
}

export type ProfilePinnedSets = {
  trades: Set<string>
  posts: Set<string>
  achievements: Map<string, number>
}

export function emptyProfilePinnedSets(): ProfilePinnedSets {
  return {
    trades: new Set(),
    posts: new Set(),
    achievements: new Map(),
  }
}

export function profilePinnedSetsFromRows(
  rows: readonly ProfilePinnedContentRow[] | null | undefined
): ProfilePinnedSets {
  const out = emptyProfilePinnedSets()
  if (!rows?.length) return out
  for (const row of rows) {
    const type = String(row.content_type ?? "").toLowerCase()
    const id = String(row.content_id ?? "")
  if (!id) continue
    if (type === "trade") out.trades.add(id)
    else if (type === "profile_post") out.posts.add(id)
    else if (type === "achievement") {
      const pos = Number(row.position)
      out.achievements.set(id, Number.isFinite(pos) ? pos : 99)
    }
  }
  return out
}

export async function fetchProfilePinnedContentRows(
  supabase: SupabaseClient,
  profileUserId: string
): Promise<{ rows: ProfilePinnedContentRow[]; error: Error | null }> {
  const { data, error } = await supabase
    .from("profile_pinned_content")
    .select("content_type, content_id, position")
    .eq("user_id", profileUserId)
    .order("position", { ascending: true })

  if (error) {
    return { rows: [], error: new Error(error.message) }
  }
  return { rows: (data ?? []) as ProfilePinnedContentRow[], error: null }
}

export function isProfilePinLimitError(message: string, code?: string | null) {
  return code === "P0001" || /pin_limit_reached/i.test(message)
}

export async function pinProfileContent(
  supabase: SupabaseClient,
  contentType: "trade" | "profile_post" | "achievement",
  contentId: string
) {
  return supabase.rpc("rpc_v1_profile_pin_content", {
    p_content_type: contentType,
    p_content_id: contentId,
    p_replace_position: undefined,
  })
}

export async function unpinProfileContent(
  supabase: SupabaseClient,
  contentType: "trade" | "profile_post" | "achievement",
  contentId: string
) {
  return supabase.rpc("rpc_v1_profile_unpin_content", {
    p_content_type: contentType,
    p_content_id: contentId,
  })
}

type TradeOrderRow = {
  id?: unknown
  created_at?: string | null
  is_pinned?: boolean | null
}

/** Trades tab — pinned column first, then newest. */
export function sortProfileTradesPinnedFirst<T extends TradeOrderRow>(
  rows: readonly T[]
): T[] {
  return [...rows].sort((a, b) => {
    const aPinned = a.is_pinned === true
    const bPinned = b.is_pinned === true
    if (aPinned !== bPinned) return aPinned ? -1 : 1
    const ta = a.created_at ? new Date(a.created_at).getTime() : 0
    const tb = b.created_at ? new Date(b.created_at).getTime() : 0
    return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0)
  })
}

function achievedAtMs(value: string | null | undefined): number {
  if (!value) return 0
  const ms = new Date(value).getTime()
  return Number.isFinite(ms) ? ms : 0
}

/** Achievements tab — showcase pins (profile_pinned_content), then is_featured, then dates. */
export function sortProfileAchievementsForGallery(
  rows: readonly Achievement[],
  pinnedPositions: ReadonlyMap<string, number>
): Achievement[] {
  return [...rows].sort((a, b) => {
    const aId = String(a.id)
    const bId = String(b.id)
    const aPos = pinnedPositions.get(aId)
    const bPos = pinnedPositions.get(bId)
    const aPinned = aPos != null
    const bPinned = bPos != null
    if (aPinned && bPinned) return (aPos as number) - (bPos as number)
    if (aPinned !== bPinned) return aPinned ? -1 : 1
    if (a.is_featured !== b.is_featured) return a.is_featured ? -1 : 1
    const dateDiff =
      achievedAtMs(b.achieved_at) - achievedAtMs(a.achieved_at)
    if (dateDiff !== 0) return dateDiff
    const sortDiff = (a.sort_order ?? 0) - (b.sort_order ?? 0)
    if (sortDiff !== 0) return sortDiff
    return aId < bId ? 1 : -1
  })
}

export function isAchievementShowcasePinned(
  achievementId: string,
  pinnedPositions: ReadonlyMap<string, number>
): boolean {
  return pinnedPositions.has(String(achievementId))
}