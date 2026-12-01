import type { FeedV2MetaKind } from "./feedSocialCardPresentation.ts"

export type FeedReelLike = {
  thumbnail_url?: string | null
}

/** Storage path or URL present for poster resolution (does not fetch video). */
export function feedReelThumbnailPathPresent(reel: FeedReelLike): boolean {
  const raw = reel.thumbnail_url != null ? String(reel.thumbnail_url).trim() : ""
  return raw !== ""
}

export function feedReelHasPoster(reel: FeedReelLike): boolean {
  return feedReelThumbnailPathPresent(reel)
}

export function feedV2MetaKindClip(): FeedV2MetaKind {
  return "clip"
}