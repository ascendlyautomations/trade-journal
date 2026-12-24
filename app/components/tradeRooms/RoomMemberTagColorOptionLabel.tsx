"use client"

import type { RoomMemberTagColorKey } from "@/lib/roomMemberTagAppearance"
import { roomMemberTagToneAttr } from "@/lib/roomMemberTagAppearance"

type Props = {
  colorKey: RoomMemberTagColorKey
  label: string
}

export default function RoomMemberTagColorOptionLabel({ colorKey, label }: Props) {
  const tone = roomMemberTagToneAttr(colorKey)
  return (
    <span className="tt-trade-room-manage-color-option">
      <span
        className="tt-room-member-tag-swatch"
        data-tt-room-tag-tone={tone}
        aria-hidden
      />
      <span>{label}</span>
    </span>
  )
}