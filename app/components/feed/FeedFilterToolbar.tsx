"use client"

import { memo, useEffect, useId, useRef, useState } from "react"
import { ChevronDown } from "lucide-react"
import type { FeedMode } from "@/app/components/feed/FeedModeToggle"
import type { FeedContentFilter } from "@/app/components/feed/feedPostHelpers"
import { UI_DROPDOWN_ITEM } from "@/lib/uiPrimitiveStyles"

const MODE_LABEL: Record<FeedMode, string> = {
  following: "Following",
  global: "Global",
}

const CONTENT_OPTIONS: { id: FeedContentFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "trades", label: "Trades" },
  { id: "reels", label: "Clips" },
  { id: "posts", label: "Posts" },
  { id: "achievements", label: "Achievements" },
]

type FeedFilterToolbarProps = {
  mode: FeedMode
  onModeChange: (mode: FeedMode) => void
  contentType: FeedContentFilter
  onContentTypeChange: (contentType: FeedContentFilter) => void
}

function FeedFilterToolbar({
  mode,
  onModeChange,
  contentType,
  onContentTypeChange,
}: FeedFilterToolbarProps) {
  const [scopeOpen, setScopeOpen] = useState(false)
  const scopeRootRef = useRef<HTMLDivElement | null>(null)
  const filterScrollerRef = useRef<HTMLDivElement | null>(null)
  const scopeMenuId = useId()

  useEffect(() => {
    if (!scopeOpen) return
    function onPointerDown(e: PointerEvent) {
      if (!scopeRootRef.current?.contains(e.target as Node)) setScopeOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setScopeOpen(false)
    }
    window.addEventListener("pointerdown", onPointerDown)
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("pointerdown", onPointerDown)
      window.removeEventListener("keydown", onKey)
    }
  }, [scopeOpen])

  useEffect(() => {
    const root = filterScrollerRef.current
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
    <div className="tt-feed-v2-toolbar w-full min-w-0">
      <div ref={scopeRootRef} className="tt-feed-v2-toolbar-scope relative shrink-0">
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={scopeOpen}
          aria-controls={scopeMenuId}
          aria-label="Feed scope"
          onClick={() => setScopeOpen((v) => !v)}
          className="tt-feed-v2-toolbar-scope-trigger"
        >
          <span className="truncate">{MODE_LABEL[mode]}</span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[color:var(--tt-text-muted)] transition-transform ${scopeOpen ? "rotate-180" : ""}`}
            strokeWidth={2.25}
            aria-hidden
          />
        </button>
        {scopeOpen ? (
          <ul
            id={scopeMenuId}
            role="listbox"
            aria-label="Feed scope"
            className="tt-pres-overlay-popover tt-feed-v2-toolbar-scope-menu absolute left-0 top-[calc(100%+4px)] z-[100] mt-0 min-w-[10.5rem] w-[min(11rem,calc(100vw-2rem))] rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-1 shadow-[var(--tt-shadow-elevated)]"
          >
            {(["following", "global"] as const).map((value) => {
              const selected = mode === value
              return (
                <li key={value} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    data-selected={selected ? "true" : "false"}
                    className={`${UI_DROPDOWN_ITEM} tt-feed-v2-toolbar-scope-option w-full rounded-[var(--tt-radius-sm)] font-medium ${
                      selected ? "bg-[color:var(--tt-selected)] text-[color:var(--tt-text)]" : ""
                    }`}
                    onClick={() => {
                      if (!selected) onModeChange(value)
                      setScopeOpen(false)
                    }}
                  >
                    {MODE_LABEL[value]}
                  </button>
                </li>
              )
            })}
          </ul>
        ) : null}
      </div>

      <div className="tt-feed-v2-toolbar-divider" aria-hidden />

      <div
        ref={filterScrollerRef}
        className="tt-feed-v2-toolbar-filters tt-mobile-web-hscroll"
        data-tt-tour-target="feedContentFilters"
      >
        {CONTENT_OPTIONS.map(({ id, label }) => {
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
    </div>
  )
}

export default memo(FeedFilterToolbar)