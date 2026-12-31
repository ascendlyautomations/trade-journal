export const ADMIN_ANALYTICS_TABS = [
  "overview",
  "user-growth",
  "engagement",
  "product-usage",
  "lifecycle",
] as const

export type AdminAnalyticsTabId = (typeof ADMIN_ANALYTICS_TABS)[number]

export const ADMIN_ANALYTICS_TAB_LABELS: Record<AdminAnalyticsTabId, string> = {
  overview: "Overview",
  "user-growth": "User growth",
  engagement: "Engagement",
  "product-usage": "Product usage",
  "lifecycle": "Lifecycle & retention",
}

/** Which RPC bundles to fetch when a tab is active (lazy load). */
export function adminAnalyticsTabFetchFlags(tab: AdminAnalyticsTabId): {
  legacy: boolean
  product: boolean
  historical: boolean
  lifecycle: boolean
} {
  return {
    legacy: tab === "overview",
    product:
      tab === "overview" ||
      tab === "user-growth" ||
      tab === "product-usage" ||
      tab === "lifecycle",
    historical: tab === "engagement",
    lifecycle: tab === "user-growth" || tab === "lifecycle",
  }
}