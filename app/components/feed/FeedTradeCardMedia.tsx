"use client"

import { memo, type MouseEvent } from "react"
import FeedPostScreenshot from "./FeedPostScreenshot"
import ViewReelBadge from "./ViewReelBadge"
import type { ReelRow } from "@/lib/reels"
import type { TradeScreenshotDisplayMode } from "@/lib/tradeScreenshotDisplay"

type FeedTradeCardMediaProps = {
  imageSrc: string | null
  priority?: boolean
  displayMode?: TradeScreenshotDisplayMode | string | null
  fixedFrameClassName?: string
  attachedReel?: ReelRow | null
  onViewReel?: (e: MouseEvent<HTMLButtonElement>) => void
  showLinkedClipOnMedia?: boolean
}

function FeedTradeCardMedia({
  imageSrc,
  priority = false,
  displayMode,
  fixedFrameClassName,
  attachedReel,
  onViewReel,
  showLinkedClipOnMedia = false,
}: FeedTradeCardMediaProps) {
  if (!imageSrc) return null

  if (fixedFrameClassName) {
    return (
      <FeedPostScreenshot
        imageSrc={imageSrc}
        priority={priority}
        displayMode={displayMode}
        fixedFrameClassName={fixedFrameClassName}
      />
    )
  }

  return (
    <div className="tt-feed-v2-trade-media">
      <FeedPostScreenshot
        imageSrc={imageSrc}
        priority={priority}
        displayMode={displayMode}
        wrapperClassName=""
      />
      {showLinkedClipOnMedia && attachedReel && onViewReel ? (
        <div className="tt-feed-v2-trade-media-clip">
          <ViewReelBadge
            onClick={onViewReel}
            className="tt-feed-v2-linked-clip-badge"
          />
        </div>
      ) : null}
    </div>
  )
}

export default memo(FeedTradeCardMedia)