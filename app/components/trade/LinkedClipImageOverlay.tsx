"use client"

import { memo, type MouseEvent } from "react"

type LinkedClipImageOverlayProps = {
  onClick: (event: MouseEvent<HTMLButtonElement>) => void
  className?: string
  /** Compact chip — matches `ViewReelBadge` footprint (profile trade screenshots). */
  size?: "default" | "compact"
}

const COMPACT_CLIP_CHIP_CLASS =
  "inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-purple-500/30 bg-purple-500/15 px-2.5 py-1 text-[10px] font-medium leading-none text-purple-400 transition hover:bg-purple-500/25 hover:text-purple-300 sm:text-xs"

function LinkedClipImageOverlay({
  onClick,
  className = "",
  size = "default",
}: LinkedClipImageOverlayProps) {
  const isCompact = size === "compact"
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={isCompact ? "View clip" : "Linked Clip"}
      className={
        isCompact
          ? `${COMPACT_CLIP_CHIP_CLASS} ${className}`.trim()
          : `inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border border-white/25 bg-violet-500/35 px-3 py-1.5 text-xs font-semibold text-white shadow-lg shadow-black/45 backdrop-blur-md transition hover:border-white/35 hover:bg-violet-500/48 sm:px-3.5 sm:py-2 sm:text-sm ${className}`.trim()
      }
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className={
          isCompact
            ? "h-3 w-3 shrink-0 opacity-90"
            : "h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4"
        }
        fill="currentColor"
        viewBox="0 0 24 24"
        aria-hidden
      >
        <path d="M8 5.14v14.72a1 1 0 0 0 1.5.86l11.04-7.36a1 1 0 0 0 0-1.72L9.5 4.28a1 1 0 0 0-1.5.86z" />
      </svg>
      {isCompact ? "View Clip" : "Linked Clip"}
    </button>
  )
}

export default memo(LinkedClipImageOverlay)
