/** Preset member-tag color keys (persisted as `room_member_tags.color_key`). */

export const ROOM_MEMBER_TAG_COLOR_KEYS = [
  "accent",
  "blue",
  "green",
  "orange",
  "purple",
  "pink",
  "teal",
  "gray",
] as const

export type RoomMemberTagColorKey = (typeof ROOM_MEMBER_TAG_COLOR_KEYS)[number]

export const ROOM_MEMBER_TAG_COLOR_OPTIONS: {
  value: RoomMemberTagColorKey
  label: string
}[] = [
  { value: "accent", label: "Accent" },
  { value: "blue", label: "Blue" },
  { value: "green", label: "Green" },
  { value: "orange", label: "Orange" },
  { value: "purple", label: "Purple" },
  { value: "pink", label: "Pink" },
  { value: "teal", label: "Teal" },
  { value: "gray", label: "Gray" },
]

export function normalizeRoomMemberTagColorKey(
  raw: string | null | undefined
): RoomMemberTagColorKey {
  const key = String(raw ?? "accent").toLowerCase()
  return (ROOM_MEMBER_TAG_COLOR_KEYS as readonly string[]).includes(key)
    ? (key as RoomMemberTagColorKey)
    : "accent"
}

/** `data-tt-room-tag-tone` value for CSS tone rules in `tradeRoomManageModal.css`. */
export function roomMemberTagToneAttr(
  colorKey: string | null | undefined
): RoomMemberTagColorKey {
  return normalizeRoomMemberTagColorKey(colorKey)
}