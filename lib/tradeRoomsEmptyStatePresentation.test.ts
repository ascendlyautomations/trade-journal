import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { describe, it } from "node:test"

describe("trade rooms empty state presentation", () => {
  it("sidebar cards use semantic v2 classes and short labels", () => {
    const create = readFileSync(
      new URL("../app/components/CreateFirstTradeRoomCard.tsx", import.meta.url),
      "utf8"
    )
    const explore = readFileSync(
      new URL("../app/components/ExploreMoreTradeRoomsCard.tsx", import.meta.url),
      "utf8"
    )
    assert.match(create, /tt-trade-rooms-v2-sidebar-action/)
    assert.match(create, /Create Trade Room/)
    assert.doesNotMatch(create, /text-blue/)
    assert.match(explore, /Explore Trade Rooms/)
    assert.doesNotMatch(explore, /text-white|text-gray/)
  })

  it("discover empty card uses nested surface panel and primary button", () => {
    const section = readFileSync(
      new URL("../app/components/CreateTradeRoomSection.tsx", import.meta.url),
      "utf8"
    )
    const css = readFileSync(
      new URL("../app/community/tradeRoomsV2Canvas.css", import.meta.url),
      "utf8"
    )
    assert.match(section, /tt-trade-rooms-v2-discover-info-panel/)
    assert.match(section, /tt-v2-btn-primary/)
    assert.doesNotMatch(section, /bg-blue|text-blue|border-blue/)
    assert.match(css, /tt-trade-rooms-v2-sidebar-action--selected/)
    assert.match(css, /tt-trade-rooms-v2-discover-info-panel/)
  })
})