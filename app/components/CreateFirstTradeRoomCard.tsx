"use client"

import { Plus } from "lucide-react"
import { cn } from "@/app/components/ui/cn"

type CreateFirstTradeRoomCardProps = {
  onClick: () => void
  disabled?: boolean
  selected?: boolean
  className?: string
}

export default function CreateFirstTradeRoomCard({
  onClick,
  disabled = false,
  selected = false,
  className = "",
}: CreateFirstTradeRoomCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-current={selected ? "page" : undefined}
      className={cn(
        "tt-trade-rooms-v2-sidebar-action",
        selected && "tt-trade-rooms-v2-sidebar-action--selected",
        className
      )}
    >
      <span className="tt-trade-rooms-v2-sidebar-action-icon" aria-hidden>
        <Plus className="h-4 w-4" strokeWidth={2.25} />
      </span>
      <span className="tt-trade-rooms-v2-sidebar-action-label">Create Trade Room</span>
    </button>
  )
}