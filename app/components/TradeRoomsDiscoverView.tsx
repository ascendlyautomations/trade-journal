"use client"

import CreateTradeRoomSection from "@/app/components/CreateTradeRoomSection"
import PopularTradeRoomsPanel from "@/app/components/dashboard/PopularTradeRoomsPanel"
import type { TradeRoomsDiscoverPane } from "@/lib/communityTradeRoomsDiscover"
import type { PopularTradeRoom } from "@/lib/popularTradeRooms"

type TradeRoomsDiscoverViewProps = {
  discoverPane: TradeRoomsDiscoverPane
  creatingRoom: boolean
  onCreateRoom: () => void
  memberRoomIds: ReadonlySet<string>
  onJoined: (room: PopularTradeRoom) => void
  onOpenRoom: (room: PopularTradeRoom) => void
  exploreHeading?: string
  exploreSubheading?: string
}

export default function TradeRoomsDiscoverView({
  discoverPane,
  creatingRoom,
  onCreateRoom,
  memberRoomIds,
  onJoined,
  onOpenRoom,
  exploreHeading = "Explore Trade Rooms",
  exploreSubheading = "Discover public Trade Rooms and join other trading communities.",
}: TradeRoomsDiscoverViewProps) {
  return (
    <div
      id="trade-rooms-discover"
      data-tt-trade-rooms-discover
      className="tt-trade-rooms-v2-discover-shell flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto"
    >
      <div
        data-tt-trade-rooms-discover-inner
        className="w-full min-w-0 space-y-5 px-4 py-4 md:px-6 md:py-5"
      >
        {discoverPane === "create" ? (
          <CreateTradeRoomSection
            onCreate={onCreateRoom}
            creating={creatingRoom}
          />
        ) : null}

        {discoverPane === "explore" ? (
          <section data-tt-trade-rooms-explore className="tt-trade-rooms-v2-discover-card">
            <PopularTradeRoomsPanel
              active
              heading={exploreHeading}
              subheading={exploreSubheading}
              listClassName="space-y-3"
              memberRoomIds={memberRoomIds}
              onJoined={onJoined}
              onOpenRoom={onOpenRoom}
            />
          </section>
        ) : null}
      </div>
    </div>
  )
}