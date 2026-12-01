import {
  achievementImagePublicUrl,
  profilePostPublicUrl,
  reelThumbnailPublicUrl,
  tradeScreenshotPublicUrl,
} from "@/lib/storagePublicUrl"
import {
  postImageSrc,
  postTradeJoin,
  type FeedItem,
} from "@/app/components/feed/feedPostHelpers"
import type { StorageImagePreset } from "@/lib/optimizedStorageImage"
import type { VaultContentType } from "./types"
import type { VaultPresentationKind } from "./vaultContentPresentation"

export function vaultTradePreviewImageUrl(
  row: Record<string, unknown>
): string | null {
  const raw =
    (row.image_url as string | null | undefined) ??
    (row.screenshot_url as string | null | undefined) ??
    null
  return tradeScreenshotPublicUrl(raw)
}

export function vaultFeedPostPreviewImageUrl(post: FeedItem): string | null {
  const fromPost = postImageSrc(
    (post.image_url as string | null | undefined) ?? null
  )
  if (fromPost) return fromPost
  const trade = postTradeJoin(post)
  return tradeScreenshotPublicUrl(
    (trade?.image_url as string | null | undefined) ?? null
  )
}

export function vaultProfilePostPreviewImageUrl(post: FeedItem): string | null {
  const raw = (post.image_url as string | null | undefined) ?? null
  const resolved = profilePostPublicUrl(raw)
  if (resolved) return resolved
  return postImageSrc(raw)
}

export function vaultReelPreviewImageUrl(post: FeedItem): string | null {
  const thumb =
    (post.thumbnail_url as string | null | undefined) ??
    (post.image_url as string | null | undefined) ??
    null
  return reelThumbnailPublicUrl(thumb)
}

export function vaultAchievementPreviewImageUrl(
  imageUrl: string | null | undefined
): string | null {
  return achievementImagePublicUrl(imageUrl)
}

export function vaultPreviewImagePreset(
  contentType: VaultContentType,
  presentationKind?: VaultPresentationKind
): StorageImagePreset {
  const kind = presentationKind ?? null
  if (kind === "trade" || kind === "trade_post" || contentType === "trade") {
    return "trade-thumb"
  }
  if (kind === "clip" || contentType === "reel") {
    return "reel-thumb"
  }
  if (kind === "achievement" || contentType === "achievement") {
    return "achievement-card"
  }
  return "feed-thumb"
}