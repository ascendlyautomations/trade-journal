import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  resolveTradeRoomsDiscoverPane,
  shouldShowTradeRoomsDiscoverView,
  tradeRoomsCreateSidebarSelected,
  tradeRoomsExploreSidebarSelected,
} from "./communityTradeRoomsDiscover.ts"

const base = {
  loadingRooms: false,
  needsJoin: false,
  roomParam: "",
  createMode: false,
  exploreMode: false,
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

  it("honors explore mode on phone web", () => {
    assert.equal(
      shouldShowTradeRoomsDiscoverView({
        ...base,
        mobileWebTradeRooms: true,
        exploreMode: true,
        memberRoomCount: 3,
      }),
      true
    )
  })
})

describe("resolveTradeRoomsDiscoverPane", () => {
  it("defaults empty members to explore", () => {
    assert.equal(
      resolveTradeRoomsDiscoverPane({
        createMode: false,
        exploreMode: false,
        memberRoomCount: 0,
      }),
      "explore"
    )
  })

  it("prefers create when create mode is set", () => {
    assert.equal(
      resolveTradeRoomsDiscoverPane({
        createMode: true,
        exploreMode: true,
        memberRoomCount: 0,
      }),
      "create"
    )
  })

  it("returns null when user has rooms and no discover query", () => {
    assert.equal(
      resolveTradeRoomsDiscoverPane({
        createMode: false,
        exploreMode: false,
        memberRoomCount: 2,
      }),
      null
    )
  })
})

describe("sidebar selection", () => {
  it("marks create and explore independently", () => {
    assert.equal(
      tradeRoomsCreateSidebarSelected({
        showCreateDiscoverView: true,
        createMode: true,
      }),
      true
    )
    assert.equal(
      tradeRoomsExploreSidebarSelected({
        showCreateDiscoverView: true,
        createMode: true,
      }),
      false
    )
    assert.equal(
      tradeRoomsExploreSidebarSelected({
        showCreateDiscoverView: true,
        createMode: false,
      }),
      true
    )
  })
})