"use client"

import { memo } from "react"
import FeedPostScreenshot from "./FeedPostScreenshot"

type FeedProfilePostMediaProps = {
  imageSrc: string | null
  imageCrop?: unknown
  priority?: boolean
  fixedFrameClassName?: string
}

function FeedProfilePostMedia({
  imageSrc,
  imageCrop,
  priority = false,
  fixedFrameClassName,
}: FeedProfilePostMediaProps) {
  if (!imageSrc) return null

  if (fixedFrameClassName) {
    return (
      <FeedPostScreenshot
        imageSrc={imageSrc}
        imageCrop={imageCrop}
        priority={priority}
        fixedFrameClassName={fixedFrameClassName}
      />
    )
  }

  return (
    <div className="tt-feed-v2-post-media">
      <FeedPostScreenshot
        imageSrc={imageSrc}
        imageCrop={imageCrop}
        priority={priority}
        wrapperClassName=""
      />
    </div>
  )
}

export default memo(FeedProfilePostMedia)