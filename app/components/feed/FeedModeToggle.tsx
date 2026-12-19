"use client"

import { memo, useEffect, useId, useRef, useState } from "react"
import { ChevronDown } from "lucide-react"

export type FeedMode = "global" | "following"

type FeedModeToggleProps = {
  mode: FeedMode
  onModeChange: (mode: FeedMode) => void
}

const MODE_LABEL: Record<FeedMode, string> = {
  following: "Following",
  global: "Global",
}

function FeedModeToggle({ mode, onModeChange }: FeedModeToggleProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    function onPointerDown(e: PointerEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false)
    }
    window.addEventListener("pointerdown", onPointerDown)
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("pointerdown", onPointerDown)
      window.removeEventListener("keydown", onKey)
    }
  }, [open])

  return (
    <div className="tt-feed-v2-mode mb-0 w-full min-w-0">
      <div ref={rootRef} className="relative flex justify-start lg:hidden">
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={menuId}
          aria-label="Feed scope"
          onClick={() => setOpen((v) => !v)}
          className="tt-feed-v2-scope-mobile-trigger inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-[15px] font-semibold tracking-tight"
        >
          <span>{MODE_LABEL[mode]}</span>
          <ChevronDown
            className={`h-3 w-3 text-[color:var(--tt-text-muted,#c0cad6)] ${open ? "rotate-180" : ""}`}
            strokeWidth={2.5}
            aria-hidden
          />
        </button>
        {open ? (
          <ul
            id={menuId}
            role="listbox"
            aria-label="Feed scope"
            className="tt-feed-v2-scope-mobile-menu absolute left-0 top-full z-50 mt-1 min-w-[10rem] overflow-hidden py-1"
          >
            {(["following", "global"] as const).map((value) => {
              const selected = mode === value
              return (
                <li key={value} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    data-selected={selected ? "true" : "false"}
                    className="tt-feed-v2-scope-mobile-option flex min-h-11 w-full items-center px-3 text-left text-sm font-medium"
                    onClick={() => {
                      if (!selected) onModeChange(value)
                      setOpen(false)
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

      <div className="tt-feed-v2-scope hidden justify-center lg:flex">
        <div className="tt-feed-v2-scope-track flex gap-1 sm:gap-0.5">
          <button
            type="button"
            data-selected={mode === "following" ? "true" : "false"}
            onClick={() => onModeChange("following")}
            className="tt-feed-v2-scope-btn"
          >
            Following
          </button>

          <button
            type="button"
            data-selected={mode === "global" ? "true" : "false"}
            onClick={() => onModeChange("global")}
            className="tt-feed-v2-scope-btn"
          >
            Global
          </button>
        </div>
      </div>
    </div>
  )
}

export default memo(FeedModeToggle)
