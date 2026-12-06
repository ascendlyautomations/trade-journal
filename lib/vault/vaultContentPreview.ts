import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/database.types"
import { fetchAchievementPostById } from "@/lib/achievementPostEngagement"
import {
  fetchProfileFeedPostById,
  fetchTradeFeedPostById,
} from "@/lib/feedContent"
import { fetchReelFeedPostById } from "@/lib/reelEngagement"
import { rpcTradeOwnerReadResult } from "@/lib/tradeOwnerRead"
import { achievementFromPost } from "@/lib/achievementPostEngagement"
import type { VaultItem } from "./types"
import { vaultRefKey } from "./types"
import {
  getVaultPreviewCache,
  setVaultPreviewCache,
  vaultPreviewCacheScope,
} from "./vaultPreviewSessionCache"
import type { VaultPresentationKind, VaultLinkedBadge } from "./vaultContentPresentation"
import {
  buildVaultAchievementPresentation,
  buildVaultFeedPostPresentation,
  buildVaultProfilePostPresentation,
  buildVaultReelPresentation,
  buildVaultTradePresentation,
} from "./vaultContentPresentation"

export type VaultContentPreview =
  | {
      status: "ready"
      presentationKind: VaultPresentationKind
      headline: string
      subline: string
      imageUrl: string | null
      authorLabel: string | null
      pnl: number | null
      direction: string | null
      rrLabel: string | null
      linkedBadges: VaultLinkedBadge[]
      showPlayOverlay: boolean
    }
  | { status: "unavailable"; message: string }

type Client = SupabaseClient<Database>

const CONCURRENCY = 6

async function mapPool<T, R>(
  items: readonly T[],
  mapper: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length)
  let index = 0
  async function worker() {
    while (index < items.length) {
      const i = index
      index += 1
      results[i] = await mapper(items[i]!)
    }
  }
  const workers = Array.from(
    { length: Math.min(CONCURRENCY, items.length) },
    () => worker()
  )
  await Promise.all(workers)
  return results
}

async function previewForItem(
  client: Client,
  item: VaultItem,
  viewerUserId: string | null | undefined
): Promise<VaultContentPreview> {
  const { contentType, contentID } = item.ref
  try {
    switch (contentType) {
      case "trade": {
        const read = await rpcTradeOwnerReadResult(client, contentID)
        if (!read.ok) {
          return {
            status: "unavailable",
            message:
              read.reason === "not_found"
                ? "This trade is no longer available."
                : "Could not load trade.",
          }
        }
        return { status: "ready", ...buildVaultTradePresentation(read.row) }
      }
      case "feed_post": {
        const post = await fetchTradeFeedPostById(client, contentID)
        if (!post) {
          return { status: "unavailable", message: "This post is no longer available." }
        }
        const built = await buildVaultFeedPostPresentation(
          client,
          post,
          viewerUserId
        )
        return { status: "ready", ...built }
      }
      case "profile_post": {
        const post = await fetchProfileFeedPostById(client, contentID)
        if (!post) {
          return { status: "unavailable", message: "This post is no longer available." }
        }
        return { status: "ready", ...buildVaultProfilePostPresentation(post) }
      }
      case "reel": {
        const post = await fetchReelFeedPostById(client, contentID)
        if (!post) {
          return { status: "unavailable", message: "This clip is no longer available." }
        }
        const built = await buildVaultReelPresentation(client, post, viewerUserId)
        return { status: "ready", ...built }
      }
      case "achievement": {
        const post = await fetchAchievementPostById(client, contentID)
        if (!post) {
          return {
            status: "unavailable",
            message: "This achievement is no longer available.",
          }
        }
        const achievement = achievementFromPost(post)
        return {
          status: "ready",
          ...buildVaultAchievementPresentation(post, {
            title: achievement.title,
            image_url: achievement.image_url,
          }),
        }
      }
      default:
        return { status: "unavailable", message: "Unsupported content type." }
    }
  } catch {
    return { status: "unavailable", message: "Could not load preview." }
  }
}

export async function hydrateVaultContentPreviews(
  client: Client,
  items: readonly VaultItem[],
  viewerUserId?: string | null
): Promise<Map<string, VaultContentPreview>> {
  vaultPreviewCacheScope(viewerUserId)
  const pairs = await mapPool(items, async (item) => {
    const refKey = vaultRefKey(item.ref)
    const cached = getVaultPreviewCache(refKey, viewerUserId)
    if (cached) return [refKey, cached] as const
    const preview = await previewForItem(client, item, viewerUserId)
    setVaultPreviewCache(refKey, preview, viewerUserId)
    return [refKey, preview] as const
  })
  return new Map(pairs)
}