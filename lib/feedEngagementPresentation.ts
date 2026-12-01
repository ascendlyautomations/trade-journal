export type FeedEngagementSurface = "default" | "feed-v2"

/** Web Feed V2 uses semantic engagement chrome; native iOS WebView keeps legacy. */
export function feedEngagementSurfaceForWeb(
  isNativeIos: boolean
): FeedEngagementSurface {
  return isNativeIos ? "default" : "feed-v2"
}