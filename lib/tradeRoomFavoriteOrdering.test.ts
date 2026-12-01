import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { sortMemberRoomsWithFavorites } from "@/lib/tradeRoomFavoriteOrdering"
import type { MemberRoomRow } from "@/lib/memberRoomsSidebar"

function room(id: string, name: string, ownerUserId: string): MemberRoomRow {
  return {
    id,
    name,
    owner_user_id: ownerUserId,
  } as MemberRoomRow
}

describe("sortMemberRoomsWithFavorites", () => {
  it("orders owned favorites before owned non-favorites, then joined favorites", () => {
    const userId = "viewer"
    const favorites = new Set(["b", "c"])
    const items = [
      room("a", "Alpha Owned", userId),
      room("b", "Bravo Owned Fav", userId),
      room("c", "Charlie Joined Fav", "other"),
      room("d", "Delta Joined", "other"),
    ]
    const ordered = sortMemberRoomsWithFavorites(items, userId, favorites)
    assert.deepEqual(
      ordered.map((r) => r.id),
      ["b", "a", "c", "d"]
    )
  })
})