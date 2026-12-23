"use client"

import { createPortal } from "react-dom"
import type { MouseEvent, ReactNode } from "react"
import { useEffect, useState } from "react"
import { useMobileWebLongPress } from "@/lib/useMobileWebLongPress"
import { usePhoneWebTouchTarget } from "@/lib/usePhoneWebTouchTarget"
import { useMobileWebSheetDismiss } from "@/lib/useMobileWebSheetDismiss"
import { useModalScrollLock } from "@/app/components/ui/modalLayout"
import { UI_MODAL_BACKDROP } from "@/lib/uiPrimitiveStyles"
import type { MessageReactionEmoji } from "@/lib/roomMessageReactions"
import MessageReactionQuickRow from "@/app/components/messages/MessageReactionQuickRow.tsx"
import UnicodeEmojiPickerOverlay from "@/app/components/messages/UnicodeEmojiPickerOverlay.tsx"

export function useDmMessageOpenActions(
  messageId: string,
  setActiveMenuId: (id: string | null) => void,
  options?: { disabled?: boolean }
) {
  const phoneWeb = usePhoneWebTouchTarget()
  const longPress = useMobileWebLongPress({
    disabled: !phoneWeb || options?.disabled,
    onLongPress: () => setActiveMenuId(messageId),
  })

  if (!phoneWeb) {
    return { phoneWeb: false as const, handlers: {} }
  }

  return {
    phoneWeb: true as const,
    handlers: {
      ...longPress.handlers,
      onContextMenu: (e: MouseEvent) => {
        e.preventDefault()
        if (options?.disabled) return
        setActiveMenuId(messageId)
      },
    },
  }
}

export function DmMessageGestureSurface({
  messageId,
  setActiveMenuId,
  disabled,
  className,
  onDoubleClick,
  domId,
  children,
}: {
  messageId: string
  setActiveMenuId: (id: string | null) => void
  disabled?: boolean
  className?: string
  onDoubleClick?: (e: MouseEvent) => void
  domId?: string
  children: ReactNode
}) {
  const { handlers } = useDmMessageOpenActions(messageId, setActiveMenuId, {
    disabled,
  })

  return (
    <div
      id={domId}
      data-dm-message-id={domId ? messageId : undefined}
      className={className}
      onDoubleClick={onDoubleClick}
      {...handlers}
    >
      {children}
    </div>
  )
}

type MobileWebDmMessageActionSheetProps = {
  open: boolean
  onClose: () => void
  canReact: boolean
  isMe: boolean
  onReply: () => void
  onDeleteForMe: () => void
  onDeleteForEveryone?: () => void
  onSelectReaction: (emoji: MessageReactionEmoji) => void
}

export function MobileWebDmMessageActionSheet({
  open,
  onClose,
  canReact,
  isMe,
  onReply,
  onDeleteForMe,
  onDeleteForEveryone,
  onSelectReaction,
}: MobileWebDmMessageActionSheetProps) {
  const [mounted, setMounted] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const sheetDismiss = useMobileWebSheetDismiss(onClose)

  useEffect(() => setMounted(true), [])
  useModalScrollLock(open)

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose])

  if (!open || !mounted) return null

  return createPortal(
    <div
      className="fixed inset-0 z-[10040] md:hidden"
      role="presentation"
      onClick={onClose}
    >
      <div className={UI_MODAL_BACKDROP} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Message actions"
        className="tt-pres-overlay-sheet absolute inset-x-0 bottom-0 rounded-t-[var(--tt-radius-xl)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] text-[color:var(--tt-text)] shadow-[var(--tt-shadow-elevated)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div {...sheetDismiss}>
          <div className="flex justify-center pt-3 pb-1">
            <div className="h-1 w-10 rounded-full bg-white/20" aria-hidden />
          </div>
        </div>
        {canReact ? (
          <div className="border-b border-white/10 px-4 py-3">
            <MessageReactionQuickRow
              onQuickPick={(emoji) => {
                onSelectReaction(emoji)
                onClose()
              }}
              onOpenFullPicker={() => setPickerOpen(true)}
              buttonClassName="flex h-11 w-11 items-center justify-center rounded-full text-xl active:bg-white/10"
              plusClassName="text-lg font-semibold text-gray-300"
            />
          </div>
        ) : null}
        <DmMessageActionSheetRows
          onReply={onReply}
          onDeleteForMe={onDeleteForMe}
          onDeleteForEveryone={onDeleteForEveryone}
          onClose={onClose}
          isMe={isMe}
        />
        <div className="h-[max(0.75rem,env(safe-area-inset-bottom))]" />
      </div>
      <UnicodeEmojiPickerOverlay
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onPick={(emoji) => {
          onSelectReaction(emoji)
          onClose()
          setPickerOpen(false)
        }}
      />
    </div>,
    document.body
  )
}

function DmMessageActionSheetRows({
  onReply,
  onDeleteForMe,
  onDeleteForEveryone,
  onClose,
  isMe,
}: {
  onReply: () => void
  onDeleteForMe: () => void
  onDeleteForEveryone?: () => void
  onClose: () => void
  isMe: boolean
}) {
  const row =
    "flex w-full min-h-11 items-center px-4 text-left text-[15px] font-medium active:bg-white/10"

  const run = (fn: () => void) => () => {
    fn()
    onClose()
  }

  return (
    <div className="py-1">
      <button type="button" className={row} onClick={run(onReply)}>
        Reply
      </button>
      <button type="button" className={`${row} text-red-300`} onClick={run(onDeleteForMe)}>
        Delete for me
      </button>
      {isMe && onDeleteForEveryone ? (
        <button
          type="button"
          className={`${row} text-red-300`}
          onClick={run(onDeleteForEveryone)}
        >
          Delete for everyone
        </button>
      ) : null}
      <button type="button" className={`${row} text-[#4EC4E0]`} onClick={onClose}>
        Cancel
      </button>
    </div>
  )
}
