import type { FeedItem } from "@/app/components/feed/feedPostHelpers"
import {
  postPublicDescription,
  postTradeJoin,
} from "@/app/components/feed/feedPostHelpers"
import { buildFeedDeepLinkHref } from "@/lib/feedDeepLink"
import { getSharedContentViewHref } from "@/lib/sharedContentNavigation"
import {
  vaultAchievementPreviewImageUrl,
  vaultFeedPostPreviewImageUrl,
  vaultProfilePostPreviewImageUrl,
  vaultReelPreviewImageUrl,
} from "@/lib/vault/vaultPreviewMediaUrl"

export function exploreFeedItemHref(item: FeedItem): string {
  if (item.feedKind === "trade") {
    const tradeId =
      item.trade_id != null
        ? String(item.trade_id)
        : postTradeJoin(item)?.id != null
          ? String(postTradeJoin(item)!.id)
          : String(item.id)
    return buildFeedDeepLinkHref({ kind: "trade", id: tradeId })
  }
  return getSharedContentViewHref(item)
}

export function exploreFeedItemKindLabel(item: FeedItem): string {
  switch (item.feedKind) {
    case "trade":
      return "Trade"
    case "reel":
      return "Clip"
    case "achievement":
      return "Achievement"
    case "profile":
    default:
      return "Post"
  }
}

export function exploreFeedItemHasMediaPreview(item: FeedItem): boolean {
  return exploreFeedItemPreviewUrl(item) != null
}

export function exploreFeedItemPreviewUrl(item: FeedItem): string | null {
  switch (item.feedKind) {
    case "trade":
      return vaultFeedPostPreviewImageUrl(item)
    case "profile":
      return vaultProfilePostPreviewImageUrl(item)
    case "reel":
      return vaultReelPreviewImageUrl(item)
    case "achievement":
      return vaultAchievementPreviewImageUrl(
        (item.image_url as string | null | undefined) ?? null
      )
    default:
      return null
  }
}

export function exploreFeedItemAuthor(item: FeedItem): {
  name: string
  username: string | null
  avatarUrl: string | null
} {
  const profiles = item.profiles as
    | { username?: string | null; avatar_url?: string | null; name?: string | null }
    | { username?: string | null; avatar_url?: string | null; name?: string | null }[]
    | null
    | undefined
  const profile = Array.isArray(profiles) ? profiles[0] : profiles
  const username = profile?.username?.trim() || null
  const name =
    profile?.name?.trim() ||
    (username ? `@${username}` : null) ||
    "Trader"
  return {
    name,
    username,
    avatarUrl: profile?.avatar_url ?? null,
  }
}

/** When display name equals handle, hide redundant @username in cards. */
export function exploreFeedItemShowUsername(author: {
  name: string
  username: string | null
}): boolean {
  const username = author.username?.trim()
  if (!username) return false
  const normalizedName = author.name.trim().replace(/^@/, "").toLowerCase()
  return normalizedName !== username.toLowerCase()
}

export function buildFeedGlobalHomeHref(): string {
  return "/feed?scope=global"
}

export function exploreFeedItemSnippet(item: FeedItem): string | null {
  if (item.feedKind === "trade") {
    const trade = postTradeJoin(item)
    const symbol = trade?.symbol?.trim()
    const desc = postPublicDescription(item)
    if (symbol && desc) return `${symbol} · ${desc}`
    if (symbol) return symbol
    return desc
  }
  const content = (item.content as string | null | undefined)?.trim()
  if (content) return content
  return null
}