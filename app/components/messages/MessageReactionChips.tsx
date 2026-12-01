"use client"

import { useState } from "react"
import {
  aggregateRoomMessageReactions,
  type MessageReactionRow,
} from "@/lib/roomMessageReactions"
import MessageReactionQuickRow from "@/app/components/messages/MessageReactionQuickRow.tsx"
import UnicodeEmojiPickerOverlay from "@/app/components/messages/UnicodeEmojiPickerOverlay.tsx"
import { SmilePlus } from "lucide-react"

export type MessageReactionChipsProps = {
  reactions: MessageReactionRow[] | null | undefined
  viewerUserId: string | null | undefined
  /** When false, chips render as static labels (spectators). */
  interactive?: boolean
  isOutgoing?: boolean
  onToggle?: (emoji: string) => void
  /** Compact 😊 trigger; omit when reactions are menu-only. */
  showPickerTrigger?: boolean
  className?: string
  theme?: "light" | "dark"
  variant?: "legacy" | "v2"
  /** Bubble-attached pills — compact native sizing. */
  density?: "default" | "compact"
  /** Compact 😊 opens full picker only (no quick emoji row). */
  pickerStyle?: "quick-row" | "compact"
}

function chipClass(
  reactedByViewer: boolean,
  isOutgoing: boolean,
  interactive: boolean,
  variant: "legacy" | "v2",
  compact: boolean
) {
  const size =
    compact ? "h-6 gap-0.5 rounded-full px-[7px] py-1 text-[13px] leading-none" : ""
  const base =
    `inline-flex items-center ${compact ? size : "gap-0.5 rounded-full px-1.5 py-0.5 text-xs leading-none"} transition `
  if (variant === "v2") {
    if (!interactive) {
      return `${base} border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] text-[color:var(--tt-text-secondary)]`
    }
    if (reactedByViewer) {
      return `${base} border border-[color:var(--tt-accent)] bg-[color:color-mix(in_srgb,var(--tt-accent)_18%,var(--tt-surface-nested))] text-[color:var(--tt-text)] ring-1 ring-[color:color-mix(in_srgb,var(--tt-accent)_35%,var(--tt-border))]`
    }
    return `${base} border border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] text-[color:var(--tt-text-secondary)] hover:bg-[color:var(--tt-surface-hover)]`
  }
  if (!interactive) {
    return base + "bg-white/10 text-gray-300"
  }
  if (reactedByViewer) {
    return (
      base +
      (isOutgoing
        ? "bg-white/25 text-white ring-1 ring-white/40"
        : "bg-blue-500/20 text-blue-100 ring-1 ring-blue-400/30")
    )
  }
  return (
    base +
    (isOutgoing
      ? "bg-white/15 text-white/90 hover:bg-white/20"
      : "bg-white/10 text-gray-300 hover:bg-white/15")
  )
}

export default function MessageReactionChips({
  reactions,
  viewerUserId,
  interactive = true,
  isOutgoing = false,
  onToggle,
  showPickerTrigger = true,
  className = "",
  theme = "dark",
  variant = "legacy",
  density = "default",
  pickerStyle = "quick-row",
}: MessageReactionChipsProps) {
  const compact = density === "compact"
  const [pickerOpen, setPickerOpen] = useState(false)
  const summaries = aggregateRoomMessageReactions(reactions, viewerUserId)
  const canPick =
    interactive && Boolean(viewerUserId) && typeof onToggle === "function"

  const handleToggle = (emoji: string) => {
    if (!canPick) return
    onToggle?.(emoji)
    setPickerOpen(false)
  }

  if (summaries.length === 0 && !canPick) return null
  if (summaries.length === 0 && !showPickerTrigger) return null

  const quickButton =
    "flex h-8 w-8 items-center justify-center rounded-full text-base active:bg-white/10 hover:bg-white/10"

  return (
    <>
      <div
        className={`flex flex-wrap items-center ${compact ? "gap-1" : "gap-1.5"} ${className}`.trim()}
      >
        {summaries.map(({ emoji, count, reactedByViewer }) =>
          canPick ? (
            <button
              key={emoji}
              type="button"
              onClick={() => handleToggle(emoji)}
              className={chipClass(reactedByViewer, isOutgoing, true, variant, compact)}
              aria-label={`${emoji} ${count}${reactedByViewer ? ", you reacted" : ""}`}
            >
              <span aria-hidden>{emoji}</span>
              {count > 1 ? (
                <span
                  className={
                    compact ? "text-[11px] font-semibold tabular-nums" : undefined
                  }
                >
                  {count}
                </span>
              ) : null}
            </button>
          ) : (
            <span
              key={emoji}
              className={chipClass(reactedByViewer, isOutgoing, false, variant, compact)}
              aria-label={`${emoji} ${count}`}
            >
              <span aria-hidden>{emoji}</span>
              {count > 1 ? (
                <span
                  className={
                    compact ? "text-[11px] font-semibold tabular-nums" : undefined
                  }
                >
                  {count}
                </span>
              ) : null}
            </span>
          )
        )}

        {canPick && showPickerTrigger ? (
          pickerStyle === "compact" ? (
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className={
                (compact
                  ? "flex h-6 w-6 items-center justify-center rounded-full"
                  : quickButton) +
                (variant === "v2"
                  ? " border border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] text-[color:var(--tt-text-secondary)] hover:bg-[color:var(--tt-surface-hover)]"
                  : isOutgoing
                    ? " text-white/85"
                    : " text-gray-400")
              }
              aria-label="Add reaction"
            >
              <SmilePlus className="h-3.5 w-3.5" aria-hidden />
            </button>
          ) : (
            <MessageReactionQuickRow
              onQuickPick={handleToggle}
              onOpenFullPicker={() => setPickerOpen(true)}
              buttonClassName={
                quickButton +
                (variant === "v2"
                  ? " text-[color:var(--tt-text-secondary)]"
                  : isOutgoing
                    ? " text-white/85"
                    : " text-gray-400")
              }
              plusClassName="text-base font-bold"
            />
          )
        ) : null}
      </div>

      {canPick ? (
        <UnicodeEmojiPickerOverlay
          open={pickerOpen}
          onClose={() => setPickerOpen(false)}
          onPick={handleToggle}
          theme={theme}
        />
      ) : null}
    </>
  )
}