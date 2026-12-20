import { MOBILE_WEB_NEUTRAL_PAGE_BG } from "@/lib/mobileWebPageSurface"
import { cn } from "@/app/components/ui/cn"

/** Shared outer shell classes for Trade Rooms Web V2 (workspace + loading). */
export const TRADE_ROOMS_V2_ROOT_CLASS = cn(
  "tt-trade-rooms-v2-root tt-mobile-web-keyboard-shell flex h-[var(--app-viewport-height)] min-h-0 flex-col overflow-hidden",
  MOBILE_WEB_NEUTRAL_PAGE_BG,
  "max-lg:px-0 max-lg:py-0"
)

export const TRADE_ROOMS_V2_PAGE_CLASS =
  "tt-trade-rooms-v2-page mx-auto flex h-full min-h-0 w-full min-w-0 max-w-[1600px] flex-col px-4 lg:px-6 xl:px-8 2xl:px-12 max-lg:max-w-none max-lg:px-0"

export const TRADE_ROOMS_V2_SHELL_CLASS =
  "tt-trade-rooms-v2-workspace flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden lg:flex-row"