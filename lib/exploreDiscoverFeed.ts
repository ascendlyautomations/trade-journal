import type { SupabaseClient } from "@supabase/supabase-js"
import type { FeedItem } from "@/app/components/feed/feedPostHelpers"
import {
  fetchFollowingIds,
  topUpMergedFeedBuffer,
} from "@/lib/feedContent"
import {
  exploreFeedItemHasMediaPreview,
} from "@/lib/exploreDiscoverPostPresentation"

export const EXPLORE_DISCOVER_POST_TARGET = 12

const EXPLORE_DISCOVER_FETCH_BATCH = 12
const EXPLORE_DISCOVER_FETCH_MAX_ITEMS = 48
const EXPLORE_DISCOVER_FETCH_ROUNDS = 6

export function prioritizeExploreDiscoverPosts(items: FeedItem[]): FeedItem[] {
  const withMedia: FeedItem[] = []
  const textOnly: FeedItem[] = []
  for (const item of items) {
    if (exploreFeedItemHasMediaPreview(item)) {
      withMedia.push(item)
    } else {
      textOnly.push(item)
    }
  }
  return [...withMedia, ...textOnly]
}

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

  let buffer: FeedItem[] = []
  let tradePage = 0
  let profilePage = 0
  let achievementPage = 0
  let reelPage = 0
  let tradeExhausted = false
  let profileExhausted = false
  let achievementExhausted = false
  let reelExhausted = false

  for (let round = 0; round < EXPLORE_DISCOVER_FETCH_ROUNDS; round++) {
    if (buffer.length >= EXPLORE_DISCOVER_FETCH_MAX_ITEMS) break

    const topped = await topUpMergedFeedBuffer(supabase, {
      scope: "global",
      userId: uid,
      followingIds,
      buffer,
      tradePage,
      profilePage,
      achievementPage,
      reelPage,
      tradeExhausted,
      profileExhausted,
      achievementExhausted,
      reelExhausted,
      targetSize: buffer.length + EXPLORE_DISCOVER_FETCH_BATCH,
      pageSize: 6,
    })

    buffer = topped.buffer
    tradePage = topped.tradePage
    profilePage = topped.profilePage
    achievementPage = topped.achievementPage
    reelPage = topped.reelPage
    tradeExhausted = topped.tradeExhausted
    profileExhausted = topped.profileExhausted
    achievementExhausted = topped.achievementExhausted
    reelExhausted = topped.reelExhausted

    const prioritized = prioritizeExploreDiscoverPosts(buffer)
    const mediaCount = prioritized.filter(exploreFeedItemHasMediaPreview).length
    if (
      prioritized.length >= EXPLORE_DISCOVER_POST_TARGET &&
      (mediaCount >= EXPLORE_DISCOVER_POST_TARGET ||
        (tradeExhausted &&
          profileExhausted &&
          achievementExhausted &&
          reelExhausted))
    ) {
      break
    }

    if (
      tradeExhausted &&
      profileExhausted &&
      achievementExhausted &&
      reelExhausted
    ) {
      break
    }
  }

  return prioritizeExploreDiscoverPosts(buffer).slice(
    0,
    EXPLORE_DISCOVER_POST_TARGET
  )
}