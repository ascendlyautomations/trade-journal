import type { SupabaseClient } from "@supabase/supabase-js"
import {
  postAttachedReel,
  postPublicDescription,
  postTradeJoin,
  type FeedItem,
} from "@/app/components/feed/feedPostHelpers"
import {
  hasResolvableLinkedTrade,
  resolveReelTradeJoin,
  type ReelRow,
} from "@/lib/reels"
import { resolveSharedTradeRowForViewer } from "@/lib/sharedTradeRead"
import {
  reelThumbnailPublicUrl,
  tradeScreenshotPublicUrl,
} from "@/lib/storagePublicUrl"
import type { VaultContentType } from "./types"
import {
  vaultAchievementPreviewImageUrl,
  vaultFeedPostPreviewImageUrl,
  vaultProfilePostPreviewImageUrl,
  vaultReelPreviewImageUrl,
  vaultTradePreviewImageUrl,
} from "./vaultPreviewMediaUrl"

export type VaultPresentationKind =
  | "trade"
  | "trade_post"
  | "post"
  | "clip"
  | "achievement"

export type VaultLinkedBadge = {
  kind: "linked_clip" | "linked_trade"
  label: string
}

export type VaultReadyPresentation = {
  presentationKind: VaultPresentationKind
  subline: string
  headline: string
  imageUrl: string | null
  authorLabel: string | null
  pnl: number | null
  direction: string | null
  rrLabel: string | null
  linkedBadges: VaultLinkedBadge[]
  showPlayOverlay: boolean
}

function feedAuthorLabel(post: FeedItem): string | null {
  const profiles = post.profiles as
    | { username?: string | null }
    | { username?: string | null }[]
    | null
    | undefined
  const row = profiles
    ? Array.isArray(profiles)
      ? profiles[0]
      : profiles
    : null
  const username = row?.username != null ? String(row.username).trim() : ""
  return username ? `@${username}` : null
}

export function classifyVaultFeedPost(post: FeedItem): {
  presentationKind: VaultPresentationKind
  subline: string
  hasTrade: boolean
  attachedReel: ReelRow | null
  trade: ReturnType<typeof postTradeJoin>
} {
  const trade = postTradeJoin(post)
  const attachedReel = postAttachedReel(post)
  const tradeId =
    trade?.id != null
      ? String(trade.id)
      : post.trade_id != null
        ? String(post.trade_id)
        : null
  const hasTrade = Boolean(
    tradeId ||
      (trade?.ticker != null && String(trade.ticker).trim()) ||
      post.pnl != null
  )
  const presentationKind: VaultPresentationKind = hasTrade ? "trade_post" : "post"
  return {
    presentationKind,
    subline: hasTrade ? "Trade" : "Post",
    hasTrade,
    attachedReel,
    trade,
  }
}

export function vaultFeedPostLinkedBadges(
  post: FeedItem,
  attachedReel: ReelRow | null
): VaultLinkedBadge[] {
  const badges: VaultLinkedBadge[] = []
  if (attachedReel?.id) {
    badges.push({ kind: "linked_clip", label: "Linked clip" })
  }
  return badges
}

export function vaultReelLinkedBadges(
  reel: FeedItem,
  viewerUserId: string | null | undefined
): VaultLinkedBadge[] {
  if (!hasResolvableLinkedTrade(reel, viewerUserId)) return []
  const trade = resolveReelTradeJoin(
    reel as { trades?: import("@/lib/reels").ReelRow["trades"] }
  )
  if (!trade?.id) return []
  return [{ kind: "linked_trade", label: "Linked trade" }]
}

export function vaultPresentationFromVaultType(
  contentType: VaultContentType
): { presentationKind: VaultPresentationKind; subline: string } {
  switch (contentType) {
    case "trade":
      return { presentationKind: "trade", subline: "Trade" }
    case "feed_post":
      return { presentationKind: "post", subline: "Post" }
    case "profile_post":
      return { presentationKind: "post", subline: "Post" }
    case "reel":
      return { presentationKind: "clip", subline: "Clip" }
    case "achievement":
      return { presentationKind: "achievement", subline: "Achievement" }
  }
}

export async function resolveVaultFeedPostImageUrl(
  client: SupabaseClient,
  post: FeedItem,
  viewerUserId: string | null | undefined,
  attachedReel: ReelRow | null,
  trade: ReturnType<typeof postTradeJoin>
): Promise<string | null> {
  const direct = vaultFeedPostPreviewImageUrl(post)
  if (direct) return direct

  const tradeId =
    trade?.id != null
      ? String(trade.id)
      : post.trade_id != null
        ? String(post.trade_id)
        : null

  if (tradeId) {
    const row = await resolveSharedTradeRowForViewer(
      client,
      tradeId,
      viewerUserId
    )
    if (row?.image_url != null) {
      const fromPublic = tradeScreenshotPublicUrl(String(row.image_url))
      if (fromPublic) return fromPublic
    }
  }

  if (attachedReel?.thumbnail_url != null) {
    return reelThumbnailPublicUrl(String(attachedReel.thumbnail_url))
  }

  return null
}

export async function buildVaultFeedPostPresentation(
  client: SupabaseClient,
  post: FeedItem,
  viewerUserId: string | null | undefined
): Promise<VaultReadyPresentation> {
  const classified = classifyVaultFeedPost(post)
  const { trade, attachedReel, presentationKind, subline } = classified

  const pnlPost = post.pnl
  const pnl =
    pnlPost != null && Number.isFinite(Number(pnlPost))
      ? Number(pnlPost)
      : null
  const ticker = trade?.ticker != null ? String(trade.ticker).trim() : ""
  const desc = postPublicDescription(post)
  const imageUrl = await resolveVaultFeedPostImageUrl(
    client,
    post,
    viewerUserId,
    attachedReel,
    trade
  )

  return {
    presentationKind,
    subline,
    headline: (ticker || desc || "Post").slice(0, 80),
    imageUrl,
    authorLabel: feedAuthorLabel(post),
    pnl,
    direction: trade?.direction ? String(trade.direction) : null,
    rrLabel: post.rr != null ? String(post.rr) : null,
    linkedBadges: vaultFeedPostLinkedBadges(post, attachedReel),
    showPlayOverlay: false,
  }
}

export async function buildVaultReelPresentation(
  client: SupabaseClient,
  post: FeedItem,
  viewerUserId: string | null | undefined
): Promise<VaultReadyPresentation> {
  void client
  const caption = post.caption != null ? String(post.caption).trim() : ""
  return {
    presentationKind: "clip",
    subline: "Clip",
    headline: (caption || "Clip").slice(0, 80),
    imageUrl: vaultReelPreviewImageUrl(post),
    authorLabel: feedAuthorLabel(post),
    pnl: null,
    direction: null,
    rrLabel: null,
    linkedBadges: vaultReelLinkedBadges(post, viewerUserId),
    showPlayOverlay: true,
  }
}

export function buildVaultTradePresentation(
  row: Record<string, unknown>
): VaultReadyPresentation {
  const symbol = String(row.symbol ?? row.ticker ?? "").trim() || "Trade"
  const pnlRaw = row.pnl ?? row.profit
  const pnl =
    pnlRaw != null && Number.isFinite(Number(pnlRaw)) ? Number(pnlRaw) : null
  const direction = String(row.direction ?? row.side ?? "").trim() || null
  const rr =
    row.rr != null && String(row.rr).trim()
      ? String(row.rr)
      : row.risk_reward != null
        ? String(row.risk_reward)
        : null
  return {
    presentationKind: "trade",
    subline: "Trade",
    headline: symbol,
    imageUrl: vaultTradePreviewImageUrl(row),
    authorLabel: null,
    pnl,
    direction,
    rrLabel: rr,
    linkedBadges: [],
    showPlayOverlay: false,
  }
}

export function buildVaultProfilePostPresentation(
  post: FeedItem
): VaultReadyPresentation {
  const content = post.content != null ? String(post.content).trim() : ""
  return {
    presentationKind: "post",
    subline: "Post",
    headline: (content || "Post").slice(0, 80),
    imageUrl: vaultProfilePostPreviewImageUrl(post),
    authorLabel: feedAuthorLabel(post),
    pnl: null,
    direction: null,
    rrLabel: null,
    linkedBadges: [],
    showPlayOverlay: false,
  }
}

export function buildVaultAchievementPresentation(
  post: FeedItem,
  achievement: { title: string; image_url: string | null }
): VaultReadyPresentation {
  return {
    presentationKind: "achievement",
    subline: "Achievement",
    headline: achievement.title.slice(0, 80),
    imageUrl: vaultAchievementPreviewImageUrl(achievement.image_url),
    authorLabel: feedAuthorLabel(post),
    pnl: null,
    direction: null,
    rrLabel: null,
    linkedBadges: [],
    showPlayOverlay: false,
  }
}