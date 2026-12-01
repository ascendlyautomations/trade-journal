import type { RoomSharePostFields } from "./roomSharePost.ts"
import { profilePostPublicUrl } from "./storagePublicUrl.ts"

function feedPostIsRoomShare(
  post: RoomSharePostFields | null | undefined
): boolean {
  const id = post?.room_id
  return id != null && String(id).trim() !== ""
}

export type FeedV2MetaKind = "trade" | "copy" | "post" | "achievement" | "clip"

export function feedProfilePostCaption(post: {
  content?: unknown
}): string | null {
  const raw = post.content != null ? String(post.content).trim() : ""
  return raw !== "" ? raw : null
}

export function feedProfilePostImageSrc(post: {
  image_url?: unknown
}): string | null {
  return profilePostPublicUrl(
    post.image_url != null ? String(post.image_url) : null
  )
}

/** Profile post has bounded media or an authorized room-share embed (not an empty frame). */
export function feedProfilePostHasVisualBody(
  post: RoomSharePostFields & { image_url?: unknown }
): boolean {
  if (feedPostIsRoomShare(post)) return true
  return feedProfilePostImageSrc(post) != null
}

export function feedAchievementPayoutDisplayable(achievement: {
  value_numeric?: unknown
  value_text?: unknown
}): boolean {
  const n = achievement.value_numeric
  if (n != null && n !== "" && Number.isFinite(Number(n))) return true
  const t = achievement.value_text
  return t != null && String(t).trim() !== ""
}

export function feedV2MetaKindFromLabel(
  metaLabel: string,
  isCopyTrade = false
): FeedV2MetaKind {
  if (isCopyTrade || metaLabel === "Copy Traded") return "copy"
  if (metaLabel === "Achievement") return "achievement"
  if (metaLabel === "Post") return "post"
  if (metaLabel === "Clip") return "clip"
  return "trade"
}