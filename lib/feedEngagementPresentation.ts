export type FeedEngagementSurface = "default" | "feed-v2" | "profile-v2"

export function isTokenEngagementSurface(
  surface: FeedEngagementSurface
): surface is "feed-v2" | "profile-v2" {
  return surface === "feed-v2" || surface === "profile-v2"
}

export function engagementUiPrefix(surface: FeedEngagementSurface): string {
  return surface === "profile-v2" ? "tt-profile-v2" : "tt-feed-v2"
}

/** Web Feed V2 uses semantic engagement chrome; native iOS WebView keeps legacy. */
export function feedEngagementSurfaceForWeb(
  isNativeIos: boolean
): FeedEngagementSurface {
  return isNativeIos ? "default" : "feed-v2"
}