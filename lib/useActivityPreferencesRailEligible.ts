"use client"

import type { RefObject } from "react"
import {
  FEED_V2_RAIL_MIN_COLUMN_WIDTH_PX,
  useFeedDiscoveryRailEligible,
} from "@/lib/useFeedDiscoveryRailEligible"

export { FEED_V2_RAIL_MIN_COLUMN_WIDTH_PX as ACTIVITY_V2_PREFS_MIN_COLUMN_WIDTH_PX }

/** Sidebar-aware width for Activity preferences panel (same threshold as Feed rail). */
export function useActivityPreferencesRailEligible(
  columnRef: RefObject<HTMLElement | null>
): boolean {
  return useFeedDiscoveryRailEligible(columnRef)
}