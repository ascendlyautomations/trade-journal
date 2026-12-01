"use client"

import DropdownMenu from "@/app/components/ui/DropdownMenu"
import { MoreVertical } from "lucide-react"
import { cn } from "@/app/components/ui/cn"

export type TradeRoomMemberRowMenuAction = {
  id: string
  label: string
  variant?: "default" | "danger"
  disabled?: boolean
  onSelect: () => void
}

type Props = {
  ariaLabel: string
  items: TradeRoomMemberRowMenuAction[]
  disabled?: boolean
  className?: string
}

export default function TradeRoomMemberRowMenu({
  ariaLabel,
  items,
  disabled,
  className,
}: Props) {
  if (items.length === 0) return null

  return (
    <DropdownMenu
      align="right"
      stopPropagation
      disabled={disabled}
      ariaLabel={ariaLabel}
      menuClassName="tt-trade-rooms-v2-portaled-dialog tt-trade-rooms-v2-message-action-menu min-w-[11rem] p-1"
      triggerButtonClassName={cn(
        "tt-trade-rooms-v2-header-icon-action h-8 w-8 shrink-0",
        className
      )}
      trigger={
        <MoreVertical
          className="tt-trade-rooms-v2-header-icon-glyph"
          aria-hidden
        />
      }
      items={items.map((item) => ({
        id: item.id,
        label: item.label,
        variant: item.variant,
        disabled: item.disabled,
        onSelect: item.onSelect,
      }))}
    />
  )
}