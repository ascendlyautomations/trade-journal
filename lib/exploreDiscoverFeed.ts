import type { SupabaseClient } from "@supabase/supabase-js"
import type { FeedItem } from "@/app/components/feed/feedPostHelpers"
import {
  fetchFollowingIds,
  topUpMergedFeedBuffer,
} from "@/lib/feedContent"

export const EXPLORE_DISCOVER_POST_TARGET = 12

/** Recent public feed mix for Explore Discover (same scope/rules as global feed). */
export async function fetchExploreDiscoverPosts(
  supabase: SupabaseClient,
  userId: string | null
): Promise<FeedItem[]> {
  const uid = userId?.trim() ?? ""
  let followingIds: string[] = []
  if (uid) {
    try {
      followingIds = await fetchFollowingIds(supabase, uid)
    } catch (error) {
      console.error("[explore] discover posts following ids:", error)
    }
  }

  const { buffer } = await topUpMergedFeedBuffer(supabase, {
    scope: "global",
    userId: uid,
    followingIds,
    buffer: [],
    tradePage: 0,
    profilePage: 0,
    achievementPage: 0,
    reelPage: 0,
    tradeExhausted: false,
    profileExhausted: false,
    achievementExhausted: false,
    reelExhausted: false,
    targetSize: EXPLORE_DISCOVER_POST_TARGET,
    pageSize: 6,
  })

  return buffer.slice(0, EXPLORE_DISCOVER_POST_TARGET)
}