import { copyTradeWireFromFeedPost } from "@/lib/copyTradePresentation"
import { postTradeJoin } from "@/app/components/feed/feedPostHelpers"

type FeedPostLike = {
  pnl?: unknown
  rr?: unknown
  trades?: unknown
}

/**
 * Single trade row for {@link PublicSocialTradeStatsPanel} from a feed post,
 * merging post-level snapshots onto the nested trade join (Profile parity).
 */
export function mergePublicSocialTradeFromFeedPost(
  post: FeedPostLike | null | undefined,
  /** Fuller trade row when available (e.g. profile list / trade detail). */
  tradeOverlay?: Record<string, unknown> | null
): Record<string, unknown> | null {
  if (!post) return tradeOverlay ?? null

  const wired = copyTradeWireFromFeedPost(post) ?? postTradeJoin(post)
  const base =
    wired && typeof wired === "object"
      ? { ...(wired as Record<string, unknown>) }
      : {}

  if (tradeOverlay && typeof tradeOverlay === "object") {
    for (const [key, value] of Object.entries(tradeOverlay)) {
      if (value !== undefined && value !== null && value !== "") {
        base[key] = value
      }
    }
  }

  const postPnl = post.pnl
  if (
    (base.pnl === undefined || base.pnl === null || base.pnl === "") &&
    postPnl !== undefined &&
    postPnl !== null &&
    postPnl !== ""
  ) {
    base.pnl = postPnl
  }

  const postRr = post.rr
  if (
    (base.rr === undefined || base.rr === null || base.rr === "") &&
    postRr !== undefined &&
    postRr !== null &&
    postRr !== ""
  ) {
    base.rr = postRr
  }

  return Object.keys(base).length > 0 ? base : null
}