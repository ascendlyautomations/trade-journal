"use client"

import DropdownMenu from "@/app/components/ui/DropdownMenu"
import { profilePath } from "@/lib/profileRoutes"
import { pendingRoomShareFromRoom } from "@/lib/roomSharePost"
import type { TradeRoomRow } from "@/lib/tradeRoomClient"
import { MoreVertical } from "lucide-react"
import { useRouter } from "next/navigation"
import {
  TRADE_ROOMS_V2_HEADER_ICON_ACTION_CLASS,
  TRADE_ROOMS_V2_HEADER_ICON_GLYPH_CLASS,
} from "@/app/components/tradeRooms/tradeRoomsV2Chrome"

type Props = {
  room: TradeRoomRow | null
  inviteLink: string | null
  user: { id: string; username?: string | null } | null
  isOwner: boolean
  canModerateRoom: boolean
  needsJoin?: boolean
  isRoomFavorited?: boolean
  disabled?: boolean
  onCopyLink: () => void
  onOpenNotifications: () => void
  onOpenManageRoom: () => void
  onOpenModeration: () => void
  onLeaveRoom: () => void
  onToggleFavorite?: () => void
  menuAlign?: "left" | "right"
}

export default function TradeRoomConversationOverflowMenu({
  room,
  inviteLink,
  user,
  isOwner,
  canModerateRoom,
  needsJoin = false,
  isRoomFavorited = false,
  disabled = false,
  onCopyLink,
  onOpenNotifications,
  onOpenManageRoom,
  onOpenModeration,
  onLeaveRoom,
  onToggleFavorite,
  menuAlign = "right",
}: Props) {
  const router = useRouter()
  const hasInvite = Boolean(inviteLink?.trim())

  const items = []

  if (hasInvite && room) {
    items.push({
      id: "share-link",
      label: "Share Link",
      onSelect: () => {
        if (!inviteLink) return
        if (typeof navigator !== "undefined" && navigator.share) {
          void navigator
            .share({
              title: room.name ?? "Trade Room",
              url: inviteLink,
            })
            .catch(() => {
              void navigator.clipboard.writeText(inviteLink)
              onCopyLink()
            })
          return
        }
        void navigator.clipboard.writeText(inviteLink)
        onCopyLink()
      },
    })
    items.push({
      id: "copy-link",
      label: "Copy Link",
      onSelect: () => {
        if (!inviteLink) return
        void navigator.clipboard.writeText(inviteLink)
        onCopyLink()
      },
    })
  }

  if (user?.id && room) {
    items.push({
      id: "create-feed-post",
      label: "Create Feed Post",
      onSelect: () => {
        const draft = pendingRoomShareFromRoom(room)
        try {
          sessionStorage.setItem(
            "pendingRoomShareDraft",
            JSON.stringify(draft)
          )
        } catch {
          // sessionStorage may be unavailable
        }
        const params = new URLSearchParams({
          tab: "posts",
          createPost: "1",
          shareRoom: draft.roomId,
        })
        router.push(`${profilePath(user)}?${params.toString()}`)
      },
    })
  }

  if (user?.id && room && !needsJoin && onToggleFavorite) {
    items.push({
      id: "favorite",
      label: isRoomFavorited ? "Unfavorite Room" : "Favorite Room",
      onSelect: onToggleFavorite,
    })
  }

  if (isOwner) {
    items.push({
      id: "room-settings",
      label: "Room Settings",
      onSelect: onOpenManageRoom,
    })
  }

  if (!isOwner && canModerateRoom) {
    items.push({
      id: "moderate",
      label: "Moderate Members",
      onSelect: onOpenModeration,
    })
  }

  items.push({
    id: "notifications",
    label: "Notifications",
    onSelect: onOpenNotifications,
  })

  if (!isOwner && user?.id) {
    items.push({
      id: "leave",
      label: "Leave Room",
      variant: "danger" as const,
      onSelect: onLeaveRoom,
    })
  }

  return (
    <DropdownMenu
      align={menuAlign}
      stopPropagation
      disabled={disabled}
      ariaLabel="Room actions"
      menuClassName="tt-trade-rooms-v2-portaled-dialog"
      triggerButtonClassName={TRADE_ROOMS_V2_HEADER_ICON_ACTION_CLASS}
      trigger={
        <MoreVertical
          className={TRADE_ROOMS_V2_HEADER_ICON_GLYPH_CLASS}
          aria-hidden
        />
      }
      items={items}
    />
  )
}