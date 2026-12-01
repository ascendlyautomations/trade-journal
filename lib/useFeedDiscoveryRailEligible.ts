"use client"

import { useEffect, useState, type RefObject } from "react"

/** Minimum content width for primary timeline (720px) + gutter + rail (~300px). */
export const FEED_V2_RAIL_MIN_COLUMN_WIDTH_PX = 1044

/**
 * Uses the feed column's available width (sidebar-aware), not raw viewport width.
 */
export function useFeedDiscoveryRailEligible(
  columnRef: RefObject<HTMLElement | null>
): boolean {
  const [eligible, setEligible] = useState(false)

  useEffect(() => {
    const el = columnRef.current
    if (!el) return

    const measure = () => {
      setEligible(el.clientWidth >= FEED_V2_RAIL_MIN_COLUMN_WIDTH_PX)
    }

    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [columnRef])

  return eligible
}