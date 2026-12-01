"use client"

import type { ReactNode } from "react"
import {
  MESSAGE_REACTION_CHIP_INSET_CLASS,
  MESSAGE_REACTION_PILL_GAP_CLASS,
  MESSAGE_REACTION_PILL_OVERLAP_PX,
} from "@/lib/messageReactionLayout"

type MessageReactionBubbleStripProps = {
  isOutgoing: boolean
  children: ReactNode
  className?: string
  /** When false, strip sits below the bubble without overlapping into content. */
  overlapBubbleEdge?: boolean
}

/**
 * In-flow reaction row attached to the bottom of a message bubble (DM + Trade Rooms).
 * Mirrors native `MessageReactionBubbleAttachment` + negative overlap padding.
 */
export default function MessageReactionBubbleStrip({
  isOutgoing,
  children,
  className = "",
  overlapBubbleEdge = true,
}: MessageReactionBubbleStripProps) {
  return (
    <div
      className={`tt-message-reaction-bubble-strip relative z-10 flex w-full max-w-full flex-wrap items-center ${MESSAGE_REACTION_PILL_GAP_CLASS} ${
        isOutgoing ? `justify-end ${MESSAGE_REACTION_CHIP_INSET_CLASS}` : `justify-start ${MESSAGE_REACTION_CHIP_INSET_CLASS}`
      } ${className}`.trim()}
      style={{
        marginTop: overlapBubbleEdge ? -MESSAGE_REACTION_PILL_OVERLAP_PX : 0,
      }}
    >
      {children}
    </div>
  )
}