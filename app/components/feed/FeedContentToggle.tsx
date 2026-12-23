"use client"

import { memo, useEffect, useRef } from "react"
import type { FeedContentFilter } from "./feedPostHelpers"

type FeedContentToggleProps = {
  contentType: FeedContentFilter
  onContentTypeChange: (contentType: FeedContentFilter) => void
}

function FeedContentToggle({
  contentType,
  onContentTypeChange,
}: FeedContentToggleProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null)
  const options: { id: FeedContentFilter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "trades", label: "Trades" },
    { id: "reels", label: "Clips" },
    { id: "posts", label: "Posts" },
    { id: "achievements", label: "Achievements" },
  ]

  useEffect(() => {
    const root = scrollerRef.current
    if (!root) return
    const selected = root.querySelector<HTMLElement>(
      `[data-feed-content-filter="${contentType}"]`
    )
    if (!selected) return
    const rootRect = root.getBoundingClientRect()
    const selRect = selected.getBoundingClientRect()
    if (selRect.left < rootRect.left) {
      root.scrollLeft -= rootRect.left - selRect.left
    } else if (selRect.right > rootRect.right) {
      root.scrollLeft += selRect.right - rootRect.right
    }
  }, [contentType])

  return (
    <div
      ref={scrollerRef}
      className="tt-feed-v2-toolbar-filters tt-mobile-web-hscroll w-full min-w-0 px-1"
    >
      {options.map(({ id, label }) => {
        const selected = contentType === id
        return (
          <button
            key={id}
            type="button"
            data-feed-content-filter={id}
            data-selected={selected ? "true" : "false"}
            onClick={() => onContentTypeChange(id)}
            aria-pressed={selected}
            className="tt-feed-v2-toolbar-filter-btn"
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}
export default memo(FeedContentToggle)
