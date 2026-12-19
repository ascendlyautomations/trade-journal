"use client"

import TradeRoomGeneralVoiceSidebarSection from "./TradeRoomGeneralVoiceSidebarSection.tsx"

type Props = {
  roomId: string
  roomName: string | null
  accessToken?: string | null
  disabled?: boolean
  compactMobileWeb?: boolean
  fetchToken: () => Promise<{
    token: string
    livekitUrl: string
    canPublish: boolean
  }>
}

/** Sidebar General Voice block (one LiveKit channel per Trade Room). */
export default function TradeRoomGeneralVoiceSidebarRow(props: Props) {
  return <TradeRoomGeneralVoiceSidebarSection {...props} />
}