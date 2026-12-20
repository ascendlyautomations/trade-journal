import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { shouldShowTradeRoomsDiscoverView } from "./communityTradeRoomsDiscover.ts"

const base = {
  loadingRooms: false,
  needsJoin: false,
  roomParam: "",
  createMode: false,
  mobileWebTradeRooms: false,
  memberRoomCount: 1,
}

describe("shouldShowTradeRoomsDiscoverView", () => {
  it("shows discover on desktop when user has no member rooms", () => {
    assert.equal(
      shouldShowTradeRoomsDiscoverView({ ...base, memberRoomCount: 0 }),
      true
    )
  })

  it("uses phone list home instead of discover when mobile web trade rooms", () => {
    assert.equal(
      shouldShowTradeRoomsDiscoverView({
        ...base,
        mobileWebTradeRooms: true,
        memberRoomCount: 0,
      }),
      false
    )
  })

  it("honors create mode on phone web", () => {
    assert.equal(
      shouldShowTradeRoomsDiscoverView({
        ...base,
        mobileWebTradeRooms: true,
        createMode: true,
        memberRoomCount: 0,
      }),
      true
    )
  })
})