import type { ExploreLiveTraderNow } from "./livekit/exploreLiveTradersNow.ts"

export const FEED_LIVE_NOW_LIMIT = 4

function communityLiveHref(roomKey: string): string {
  const key = roomKey.trim()
  if (!key) return "/community"
  const params = new URLSearchParams()
  params.set("room", key)
  params.set("live", "1")
  return `/community?${params.toString()}`
}

export function feedLiveBroadcastHref(item: ExploreLiveTraderNow): string {
  if (item.roomSlug?.trim()) {
    return communityLiveHref(item.roomSlug)
  }
  return `/community?room=${encodeURIComponent(item.roomId)}&live=1`
}

export function feedLiveCardTitle(item: ExploreLiveTraderNow): string {
  const title = item.streamTitle?.trim()
  if (title) return title
  return item.roomName?.trim() || "Live stream"
}

export function feedLiveHostLabel(item: ExploreLiveTraderNow): string {
  return (
    item.broadcasterDisplayName?.trim() ||
    item.broadcasterUsername?.trim() ||
    "Trader"
  )
}

export function formatFeedLiveViewerCount(count: number | null | undefined): string | null {
  if (typeof count !== "number" || !Number.isFinite(count) || count < 0) {
    return null
  }
  return `${count.toLocaleString()} watching`
}