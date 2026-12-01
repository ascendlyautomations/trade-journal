"use client"

import { memo } from "react"
import ReelClipPlayOverlay from "@/app/components/ReelClipPlayOverlay"
import ReelIdlePoster from "@/app/components/ReelIdlePoster"
import { formatReelDuration, type ReelRow } from "@/lib/reels"

export type ReelThumbnailPreviewProps = {
  reel: Pick<ReelRow, "thumbnail_url" | "duration_seconds">
  onClick?: () => void
  className?: string
  priority?: boolean
  /** Defaults to max-w-[280px] — use a smaller width on compact trade cards. */
  maxWidthClass?: string
  showDuration?: boolean
  /** Feed V2 semantic chrome under [data-tt-feed-v2]. */
  feedV2?: boolean
}

function ReelThumbnailPreview({
  reel,
  onClick,
  className = "",
  maxWidthClass = "max-w-[280px]",
  priority = false,
  showDuration = true,
  feedV2 = false,
}: ReelThumbnailPreviewProps) {
  const interactive = onClick != null
  const widthClass = maxWidthClass ?? (feedV2 ? "max-w-full" : "max-w-[280px]")

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onClick?.()
      }}
      disabled={!interactive}
      className={`relative mx-auto block w-full overflow-hidden rounded-xl ${
        feedV2
          ? "tt-feed-v2-reel-thumb border border-transparent bg-[var(--tt-media-backdrop,#0a0a0a)]"
          : `border border-white/10 bg-black/40`
      } ${widthClass} ${
        interactive
          ? feedV2
            ? "cursor-pointer transition hover:opacity-[0.98]"
            : "cursor-pointer transition hover:border-violet-400/30"
          : "cursor-default"
      } ${className}`}
      aria-label={interactive ? "Watch linked clip" : undefined}
    >
      <ReelIdlePoster
        thumbnailUrl={reel.thumbnail_url}
        priority={priority}
        className="aspect-[9/16] w-full object-cover"
      />
      <ReelClipPlayOverlay />
      {showDuration && reel.duration_seconds != null ? (
        <span className="pointer-events-none absolute bottom-2 right-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-white">
          {formatReelDuration(Number(reel.duration_seconds))}
        </span>
      ) : null}
    </button>
  )
}

export default memo(ReelThumbnailPreview)
