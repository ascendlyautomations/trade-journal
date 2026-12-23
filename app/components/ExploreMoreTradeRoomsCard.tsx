"use client"

import { Compass } from "lucide-react"
import { cn } from "@/app/components/ui/cn"

type ExploreMoreTradeRoomsCardProps = {
  onClick: () => void
  selected?: boolean
  className?: string
}

export default function ExploreMoreTradeRoomsCard({
  onClick,
  selected = false,
  className = "",
}: ExploreMoreTradeRoomsCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={selected ? "page" : undefined}
      className={cn(
        "tt-trade-rooms-v2-sidebar-action tt-trade-rooms-v2-sidebar-action--explore",
        selected && "tt-trade-rooms-v2-sidebar-action--selected",
        className
      )}
    >
      <span className="tt-trade-rooms-v2-sidebar-action-icon" aria-hidden>
        <Compass className="h-4 w-4" strokeWidth={2} />
      </span>
      <span className="tt-trade-rooms-v2-sidebar-action-label">Explore Trade Rooms</span>
    </button>
  )
}