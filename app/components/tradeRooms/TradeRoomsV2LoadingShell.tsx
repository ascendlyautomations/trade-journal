import { SkeletonTradeRoomsV2Page } from "@/app/components/ui/skeletons"
import { cn } from "@/app/components/ui/cn"
import {
  TRADE_ROOMS_V2_PAGE_CLASS,
  TRADE_ROOMS_V2_ROOT_CLASS,
  TRADE_ROOMS_V2_SHELL_CLASS,
} from "@/app/components/tradeRooms/tradeRoomsV2LayoutClasses"

type Props = {
  className?: string
}

/**
 * Route / Suspense fallback shell — matches `TradeRoomsV2Workspace` markup and
 * `tradeRoomsV2Canvas.css` tokens so appearance is correct before hydration.
 */
export default function TradeRoomsV2LoadingShell({ className }: Props) {
  return (
    <div
      data-tt-trade-rooms-v2
      data-tt-native-surface="community"
      data-tt-trade-rooms
      data-tt-presentation-root=""
      data-tt-presentation-migrated=""
      className={cn(TRADE_ROOMS_V2_ROOT_CLASS, className)}
      aria-busy="true"
      aria-label="Loading Trade Rooms"
    >
      <div className={TRADE_ROOMS_V2_PAGE_CLASS}>
        <div data-tt-trade-rooms-shell className={TRADE_ROOMS_V2_SHELL_CLASS}>
          <SkeletonTradeRoomsV2Page />
        </div>
      </div>
    </div>
  )
}