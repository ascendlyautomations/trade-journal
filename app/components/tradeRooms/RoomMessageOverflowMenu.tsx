"use client"

import DropdownMenu, {
  type DropdownMenuItem,
} from "@/app/components/ui/DropdownMenu"
import ConfirmModal from "@/app/components/ui/ConfirmModal"
import {
  TRADE_ROOMS_V2_HEADER_ICON_GLYPH_CLASS,
} from "@/app/components/tradeRooms/tradeRoomsV2Chrome"
import {
  listRoomMessageMenuActions,
  roomMessageDeleteNeedsConfirm,
} from "@/lib/roomMessageMenuPermissions"
import {
  canDeleteRoomMessage,
  canEditRoomMessage,
  isOwnRoomMessage,
} from "@/lib/roomModeration"
import { MoreVertical, Pin, PinOff, Pencil, Trash2 } from "lucide-react"
import { useMemo, useState, type ReactNode } from "react"
import { cn } from "@/app/components/ui/cn"

type Message = {
  id: string
  user_id: string
  type?: string | null
  pinned?: boolean | null
}

type Props = {
  message: Message
  viewerUserId: string | null | undefined
  isRoomOwner: boolean
  isRoomModerator?: boolean
  roomOwnerUserId?: string | null
  senderTagIds?: string[]
  roomMemberTags?: { id: string; name: string }[]
  activeMenuId: string | null
  setActiveMenuId: (id: string | null) => void
  onEdit: () => void
  onDelete: () => void
  onTogglePin?: (messageId: string, pinned: boolean | null | undefined) => void
  deleting?: boolean
  /** Visual placement relative to the bubble (incoming = menu on the right). */
  edge: "leading" | "trailing"
}

function menuRow(icon: ReactNode, label: string) {
  return (
    <span className="flex w-full items-center gap-2 text-sm">
      {icon}
      <span>{label}</span>
    </span>
  )
}

export default function RoomMessageOverflowMenu({
  message,
  viewerUserId,
  isRoomOwner,
  isRoomModerator = false,
  roomOwnerUserId,
  senderTagIds,
  roomMemberTags,
  activeMenuId,
  setActiveMenuId,
  onEdit,
  onDelete,
  onTogglePin,
  deleting = false,
  edge,
}: Props) {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)

  const moderationOptions = {
    isRoomOwner,
    isRoomModerator,
    roomOwnerUserId,
    senderTagIds,
    tags: roomMemberTags,
  }

  const actionIds = listRoomMessageMenuActions(message, {
    viewerUserId,
    isRoomOwner,
    isRoomModerator,
    roomOwnerUserId,
    senderTagIds,
    roomMemberTags,
  })

  const menuOpen = activeMenuId === message.id

  const items = useMemo((): DropdownMenuItem[] => {
    if (actionIds.length === 0) return []

    const rows: DropdownMenuItem[] = []
    let destructivePending = false

    for (const id of actionIds) {
      if (id === "pin" && onTogglePin) {
        rows.push({
          id: "pin",
          label: menuRow(
            <Pin className="h-4 w-4 shrink-0" aria-hidden />,
            "Pin Message"
          ),
          onSelect: () => onTogglePin(message.id, message.pinned),
        })
      } else if (id === "unpin" && onTogglePin) {
        rows.push({
          id: "unpin",
          label: menuRow(
            <PinOff className="h-4 w-4 shrink-0" aria-hidden />,
            "Unpin Message"
          ),
          onSelect: () => onTogglePin(message.id, message.pinned),
        })
      } else if (id === "edit" && canEditRoomMessage(viewerUserId, message)) {
        rows.push({
          id: "edit",
          label: menuRow(
            <Pencil className="h-4 w-4 shrink-0" aria-hidden />,
            "Edit Message"
          ),
          onSelect: onEdit,
        })
      } else if (
        id === "delete-everyone" &&
        canDeleteRoomMessage(viewerUserId, message, moderationOptions)
      ) {
        if (!destructivePending && rows.length > 0) {
          rows.push({ id: "divider-delete", label: "", kind: "divider" })
          destructivePending = true
        }
        const own = isOwnRoomMessage(viewerUserId, message)
        rows.push({
          id: "delete-everyone",
          label: menuRow(
            <Trash2 className="h-4 w-4 shrink-0" aria-hidden />,
            own ? "Delete Message" : "Delete for Everyone"
          ),
          variant: "danger",
          disabled: deleting,
          onSelect: () => {
            if (roomMessageDeleteNeedsConfirm(viewerUserId, message)) {
              setConfirmDeleteOpen(true)
              return
            }
            onDelete()
          },
        })
      }
    }

    return rows
  }, [
    actionIds,
    deleting,
    message,
    moderationOptions,
    onDelete,
    onEdit,
    onTogglePin,
    viewerUserId,
  ])

  if (items.length === 0) return null

  return (
    <>
      <div
        className={cn(
          "tt-trade-rooms-v2-message-overflow z-20 flex shrink-0 self-start pt-1",
          edge === "leading" ? "order-first" : "order-last",
          menuOpen
            ? "opacity-100"
            : "opacity-100 md:opacity-0 md:group-hover/room-msg:opacity-100 md:group-focus-within/room-msg:opacity-100"
        )}
      >
        <DropdownMenu
          align={edge === "leading" ? "right" : "left"}
          stopPropagation
          ariaLabel="Message actions"
          menuClassName="tt-trade-rooms-v2-portaled-dialog tt-trade-rooms-v2-message-action-menu min-w-[12.5rem] p-1"
          className="inline-flex"
          open={menuOpen}
          onOpenChange={(next) =>
            setActiveMenuId(next ? message.id : null)
          }
          triggerButtonClassName={cn(
            "tt-trade-rooms-v2-message-overflow-trigger",
            "inline-flex h-8 w-8 items-center justify-center rounded-md",
            "border border-transparent text-[color:var(--tt-text-muted)]",
            "hover:border-[color:var(--tt-border)] hover:bg-[color:var(--tt-surface-hover)] hover:text-[color:var(--tt-text)]",
            "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[color:var(--tt-accent)]"
          )}
          trigger={
            <MoreVertical
              className={TRADE_ROOMS_V2_HEADER_ICON_GLYPH_CLASS}
              aria-hidden
            />
          }
          items={items}
        />
      </div>
      <ConfirmModal
        open={confirmDeleteOpen}
        title="Delete for everyone?"
        description="This message will be removed for all room members. Shared trades and other content are not deleted."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        destructive
        loading={deleting}
        loadingLabel="Deleting…"
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => {
          setConfirmDeleteOpen(false)
          onDelete()
        }}
      />
    </>
  )
}