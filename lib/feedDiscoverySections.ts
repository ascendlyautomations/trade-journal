/** Desktop feed discovery rail section order (product parity with native Explore ordering). */
export const FEED_DISCOVERY_SECTION_ORDER = [
  "live",
  "suggestedTraders",
  "popularRooms",
] as const

export type FeedDiscoverySectionId = (typeof FEED_DISCOVERY_SECTION_ORDER)[number]