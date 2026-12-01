"use client"

import DropdownMenu from "@/app/components/ui/DropdownMenu"
import {
  TRADE_ROOMS_V2_HEADER_ICON_GLYPH_CLASS,
} from "@/app/components/tradeRooms/tradeRoomsV2Chrome"
import { MoreVertical } from "lucide-react"

type Props = {
  channelName: string
  onEditChannel: () => void
}

export default function TradeRoomChannelRowMenu({
  channelName,
  onEditChannel,
}: Props) {
  return (
    <DropdownMenu
      align="right"
      stopPropagation
      ariaLabel={`${channelName} channel actions`}
      menuClassName="tt-trade-rooms-v2-portaled-dialog"
      className="tt-trade-rooms-v2-channel-settings shrink-0"
      triggerButtonClassName="tt-trade-rooms-v2-channel-settings-btn flex h-8 w-8 items-center justify-center rounded-md border-0 bg-transparent p-0 text-[color:var(--tt-text-muted)] hover:text-[color:var(--tt-text)]"
      trigger={
        <MoreVertical
          className={TRADE_ROOMS_V2_HEADER_ICON_GLYPH_CLASS}
          aria-hidden
        />
      }
      items={[
        {
          id: "edit-channel",
          label: "Channel Settings",
          onSelect: onEditChannel,
        },
      ]}
    />
  )
}