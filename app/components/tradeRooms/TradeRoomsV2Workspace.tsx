"use client"

import type { ReactNode } from "react"
import { cn } from "@/app/components/ui/cn"
import {
  TRADE_ROOMS_V2_PAGE_CLASS,
  TRADE_ROOMS_V2_ROOT_CLASS,
  TRADE_ROOMS_V2_SHELL_CLASS,
} from "@/app/components/tradeRooms/tradeRoomsV2LayoutClasses"

type Props = {
  children: ReactNode
  className?: string
}

export default function TradeRoomsV2Workspace({ children, className }: Props) {
  return (
    <div
      data-tt-trade-rooms-v2
      data-tt-native-surface="community"
      data-tt-trade-rooms
      data-tt-presentation-root=""
      data-tt-presentation-migrated=""
      className={cn(TRADE_ROOMS_V2_ROOT_CLASS, className)}
    >
      <div className={TRADE_ROOMS_V2_PAGE_CLASS}>
        <div data-tt-trade-rooms-shell className={TRADE_ROOMS_V2_SHELL_CLASS}>
          {children}
        </div>
      </div>
    </div>
  )
}