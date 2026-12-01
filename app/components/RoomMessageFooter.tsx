"use client"

import ReplyActionButton from "@/app/components/replies/ReplyActionButton"
import MessageReactionChips from "@/app/components/messages/MessageReactionChips"
import MessageReactionBubbleStrip from "@/app/components/messages/MessageReactionBubbleStrip"
import {
  aggregateRoomMessageReactions,
  type MessageReactionEmoji,
  type MessageReactionRow,
} from "@/lib/roomMessageReactions"

type RoomMessageFooterProps = {
  messageId: string
  reactions: MessageReactionRow[] | null | undefined
  viewerUserId: string | null | undefined
  /** When true, show chips only (spectators / needs join). */
  readOnly?: boolean
  disabled?: boolean
  onReply?: () => void
  onToggle: (messageId: string, reaction: MessageReactionEmoji) => void
  attachToBubble?: boolean
  isOutgoing?: boolean
  messagesV2?: boolean
}

export default function RoomMessageFooter({
  messageId,
  reactions,
  viewerUserId,
  readOnly = false,
  disabled = false,
  onReply,
  onToggle,
  attachToBubble = false,
  isOutgoing = false,
  messagesV2 = false,
}: RoomMessageFooterProps) {
  const interactive = !readOnly && !disabled && Boolean(viewerUserId)
  const hasSummaries =
    aggregateRoomMessageReactions(reactions, viewerUserId).length > 0
  const useBubbleOverlap = attachToBubble && hasSummaries

  if (!hasSummaries && !interactive) return null
  if (attachToBubble && !hasSummaries && !interactive) return null

  const handleToggle = (emoji: MessageReactionEmoji) => {
    if (!interactive) return
    onToggle(messageId, emoji)
  }

  const chips = (
    <MessageReactionChips
      reactions={reactions}
      viewerUserId={viewerUserId}
      interactive={interactive}
      isOutgoing={isOutgoing}
      onToggle={handleToggle}
      showPickerTrigger={interactive}
      pickerStyle={attachToBubble ? "compact" : "quick-row"}
      variant={messagesV2 ? "v2" : "legacy"}
      density={attachToBubble ? "compact" : "default"}
    />
  )

  if (attachToBubble && useBubbleOverlap) {
    return (
      <MessageReactionBubbleStrip
        isOutgoing={isOutgoing}
        className="pointer-events-auto"
        overlapBubbleEdge
      >
        {chips}
        {onReply && !readOnly ? (
          <ReplyActionButton onReply={onReply} className="opacity-100" />
        ) : null}
      </MessageReactionBubbleStrip>
    )
  }

  if (attachToBubble && !hasSummaries && interactive) {
    return (
      <div
        className={`mt-1 flex w-full flex-wrap items-center gap-2 ${
          isOutgoing ? "justify-end" : "justify-start"
        }`}
      >
        {chips}
        {onReply && !readOnly ? (
          <ReplyActionButton onReply={onReply} className="opacity-100" />
        ) : null}
      </div>
    )
  }

  if (readOnly) {
    if (!hasSummaries) return null
    return <div className="mt-1">{chips}</div>
  }

  return (
    <div className="mt-1 flex flex-wrap items-center gap-3">
      {chips}
      {onReply ? (
        <ReplyActionButton onReply={onReply} className="opacity-100" />
      ) : null}
    </div>
  )
}