"use client"

import type { ReactNode } from "react"
import { MOBILE_WEB_NEUTRAL_PAGE_BG } from "@/lib/mobileWebPageSurface"
import { cn } from "@/app/components/ui/cn"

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
      className={cn(
        "tt-trade-rooms-v2-root tt-mobile-web-keyboard-shell flex h-[var(--app-viewport-height)] min-h-0 flex-col overflow-hidden",
        MOBILE_WEB_NEUTRAL_PAGE_BG,
        "max-md:px-0 max-md:py-0",
        className
      )}
    >
      <div className="tt-trade-rooms-v2-page mx-auto flex h-full min-h-0 w-full min-w-0 max-w-[1600px] flex-col px-4 md:px-6 xl:px-8 2xl:px-12 max-md:max-w-none max-md:px-0">
        <div
          data-tt-trade-rooms-shell
          className="tt-trade-rooms-v2-workspace flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden md:flex-row"
        >
          {children}
        </div>
      </div>
    </div>
  )
}