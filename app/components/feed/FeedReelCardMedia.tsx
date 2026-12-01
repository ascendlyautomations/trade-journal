"use client"

import { memo, type MouseEvent } from "react"
import ReelThumbnailPreview from "@/app/components/ReelThumbnailPreview"
import type { ReelRow } from "@/lib/reels"

type FeedReelCardMediaProps = {
  reel: Pick<ReelRow, "thumbnail_url" | "duration_seconds">
  priority?: boolean
  feedV2?: boolean
  onOpen?: (e?: MouseEvent<HTMLButtonElement>) => void
}

function FeedReelCardMedia({
  reel,
  priority = false,
  feedV2 = false,
  onOpen,
}: FeedReelCardMediaProps) {
  const preview = (
    <ReelThumbnailPreview
      reel={reel}
      onClick={onOpen ? () => onOpen() : undefined}
      priority={priority}
      feedV2={feedV2}
      maxWidthClass={feedV2 ? "max-w-full" : undefined}
    />
  )

  if (!feedV2) return preview

  return <div className="tt-feed-v2-reel-media">{preview}</div>
}

export default memo(FeedReelCardMedia)