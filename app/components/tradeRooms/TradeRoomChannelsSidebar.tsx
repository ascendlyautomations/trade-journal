"use client"

import TradeRoomChannelRowMenu from "@/app/components/tradeRooms/TradeRoomChannelRowMenu"
import TradeRoomGeneralVoiceSidebarRow from "@/app/components/tradeRooms/live/TradeRoomGeneralVoiceSidebarRow"
import { TRADE_ROOM_VALIDATION } from "@/lib/tradeRoomConfiguration"
import { cn } from "@/app/components/ui/cn"
import { Megaphone } from "lucide-react"

export type TradeRoomChannelSection = {
  id: string
  name: string
  allow_members_chat?: boolean
}

type Props = {
  className?: string
  showsGeneralVoice: boolean
  selectedRoomId: string | null
  roomName: string | null
  liveKitAccessToken: string | null
  needsJoin: boolean
  fetchLiveKitVoiceToken: () => Promise<{
    token: string
    livekitUrl: string
    canPublish: boolean
  }>
  sections: TradeRoomChannelSection[]
  selectedSectionId: string | null
  onSelectSection: (sectionId: string) => void
  isOwner: boolean
  onOpenChannelSettings: (section: TradeRoomChannelSection) => void
  onAddChannel: () => void
}

export default function TradeRoomChannelsSidebar({
  className,
  showsGeneralVoice,
  selectedRoomId,
  roomName,
  liveKitAccessToken,
  needsJoin,
  fetchLiveKitVoiceToken,
  sections,
  selectedSectionId,
  onSelectSection,
  isOwner,
  onOpenChannelSettings,
  onAddChannel,
}: Props) {
  if (!selectedRoomId || (sections.length === 0 && !showsGeneralVoice)) {
    return null
  }

  return (
    <aside
      className={cn(
        "tt-trade-rooms-v2-channels-column hidden shrink-0 md:flex",
        className
      )}
      aria-label="Channels"
    >
      <div className="tt-trade-rooms-v2-column-header hidden md:block">
        <p className="tt-trade-rooms-v2-column-title">Channels</p>
      </div>
      <div className="tt-trade-rooms-v2-scroll p-2">
        {showsGeneralVoice ? (
          <TradeRoomGeneralVoiceSidebarRow
            roomId={selectedRoomId}
            roomName={roomName}
            accessToken={liveKitAccessToken}
            disabled={needsJoin}
            fetchToken={fetchLiveKitVoiceToken}
          />
        ) : null}
        {sections.map((section) => {
          const selected = selectedSectionId === section.id
          const announcement = section.allow_members_chat === false
          return (
            <div
              key={section.id}
              className={cn(
                "tt-trade-rooms-v2-channel-row",
                selected && "tt-trade-rooms-v2-channel-row--selected"
              )}
            >
              <button
                type="button"
                onClick={() => onSelectSection(section.id)}
                className="tt-trade-rooms-v2-channel-row-button flex min-w-0 items-center gap-1.5 truncate"
              >
                {announcement ? (
                  <Megaphone
                    className="h-3.5 w-3.5 shrink-0 text-[color:var(--tt-text-secondary)]"
                    aria-hidden
                  />
                ) : null}
                <span className="truncate">{section.name}</span>
              </button>
              {isOwner ? (
                <TradeRoomChannelRowMenu
                  channelName={section.name}
                  onEditChannel={() => onOpenChannelSettings(section)}
                />
              ) : null}
            </div>
          )
        })}
        {isOwner && sections.length < TRADE_ROOM_VALIDATION.maxChannels ? (
          <button
            type="button"
            onClick={onAddChannel}
            className="tt-trade-rooms-v2-add-channel"
          >
            + Add Channel
          </button>
        ) : null}
      </div>
    </aside>
  )
}