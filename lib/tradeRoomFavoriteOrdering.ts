import type { MemberRoomRow } from "@/lib/memberRoomsSidebar"
import { viewerOwnsTradeRoom } from "@/lib/tradeRoomViewerOwnership"

/** Owned first, then joined; favorited first within each group; name sort within buckets. */
export function sortMemberRoomsWithFavorites(
  items: MemberRoomRow[],
  userId: string,
  favoriteRoomIds: ReadonlySet<string>
): MemberRoomRow[] {
  const ownedFavorites: MemberRoomRow[] = []
  const ownedOther: MemberRoomRow[] = []
  const joinedFavorites: MemberRoomRow[] = []
  const joinedOther: MemberRoomRow[] = []

  const byName = (a: MemberRoomRow, b: MemberRoomRow) =>
    String(a.name ?? "").localeCompare(String(b.name ?? ""), undefined, {
      sensitivity: "base",
    })

  for (const room of items) {
    const owned = viewerOwnsTradeRoom(room, userId)
    const favorited = favoriteRoomIds.has(room.id)
    if (owned) {
      if (favorited) ownedFavorites.push(room)
      else ownedOther.push(room)
    } else if (favorited) {
      joinedFavorites.push(room)
    } else {
      joinedOther.push(room)
    }
  }

  ownedFavorites.sort(byName)
  ownedOther.sort(byName)
  joinedFavorites.sort(byName)
  joinedOther.sort(byName)

  return [
    ...ownedFavorites,
    ...ownedOther,
    ...joinedFavorites,
    ...joinedOther,
  ]
}