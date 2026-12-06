import { describe, it, beforeEach } from "node:test"
import assert from "node:assert/strict"
import path from "node:path"
import fs from "node:fs"
import {
  applyRoomSectionMessageFilter,
  buildRoomMessagesCacheKey,
  buildOlderRoomMessagesOrFilter,
  roomMessageMatchesSectionFilter,
} from "./roomSectionMessageQuery.ts"
import {
  dedupeRoomMessagesById,
  mergeRoomMessagePages,
} from "./roomMessagePageMerge.ts"
import { decodeTradeRoomsHomeBootstrapV1 } from "./tradeRoomsHomeContracts.ts"
import {
  clearTradeRoomsHomeBootstrapCache,
  tradeRoomsHomeBootstrapCacheKey,
  writeTradeRoomsHomeBootstrapCache,
  readTradeRoomsHomeBootstrapCache,
} from "./tradeRoomsHomeBootstrapCache.ts"
import { __resetTradeRoomsHomeBootstrapFlightsForTests } from "./tradeRoomsHomeBootstrapSingleFlight.ts"
import {
  clearActivityBootstrapCache,
  activityBootstrapCacheKey,
  writeActivityBootstrapCache,
} from "./activityBootstrapCache.ts"
import { activityBootstrapFilterCacheKey } from "./activityBootstrapFilters.ts"
import { __resetActivityBootstrapFlightsForTests } from "./activityBootstrapSingleFlight.ts"
import {
  acquireRoomLiveSubscription,
  clearRoomLiveSubscriptionsForViewer,
  countActiveRoomLiveSubscriptions,
  roomLiveChannelTopic,
} from "./roomLiveSubscriptionRegistry.ts"
import { BackendV2RpcNames } from "./versioning.ts"
import { decodeActivityBootstrapV1 } from "./contracts.ts"
import { activityBootstrapFixture } from "./fixtures.ts"

describe("Batch 3 C2 — room section message query", () => {
  const sections = [
    { id: "s-general", name: "General" },
    { id: "s-alerts", name: "Alerts" },
  ]

  it("builds stable cache keys", () => {
    const key = buildRoomMessagesCacheKey("r1", sections, "s-general")
    assert.match(key, /^r1::s-general::/)
  })

  it("matches General channel null section_id rows", () => {
    assert.equal(
      roomMessageMatchesSectionFilter(
        { section_id: null },
        sections,
        { len: 2, id: "s-general" }
      ),
      true
    )
    assert.equal(
      roomMessageMatchesSectionFilter(
        { section_id: "s-alerts" },
        sections,
        { len: 2, id: "s-general" }
      ),
      false
    )
  })

  it("builds older-page OR filter from oldest cursor row", () => {
    const or = buildOlderRoomMessagesOrFilter({
      created_at: "2026-01-01T00:00:00Z",
      id: "msg-9",
    })
    assert.match(or, /created_at\.lt\./)
    assert.match(or, /id\.lt\.msg-9/)
  })

  it("applyRoomSectionMessageFilter chains eq room_id", () => {
    const calls: string[] = []
    const q = {
      eq: (col: string, val: string) => {
        calls.push(`${col}=${val}`)
        return q
      },
      or: (expr: string) => {
        calls.push(`or:${expr}`)
        return q
      },
      is: () => q,
    }
    applyRoomSectionMessageFilter(q, "room-1", sections, "s-general")
    assert.ok(calls.some((c) => c === "room_id=room-1"))
  })
})

describe("Batch 3 C2 — message page merge", () => {
  it("dedupes by id and sorts chronologically", () => {
    const merged = mergeRoomMessagePages(
      [
        { id: "2", created_at: "2026-01-02T00:00:00Z" },
        { id: "1", created_at: "2026-01-01T00:00:00Z" },
      ],
      [
        { id: "2", created_at: "2026-01-02T00:00:00Z" },
        { id: "3", created_at: "2026-01-03T00:00:00Z" },
      ]
    )
    assert.deepEqual(merged.map((m) => m.id), ["1", "2", "3"])
  })

  it("dedupeRoomMessagesById keeps first occurrence", () => {
    const rows = dedupeRoomMessagesById([
      { id: "a", x: 1 },
      { id: "a", x: 2 },
      { id: "b", x: 3 },
    ])
    assert.equal(rows.length, 2)
    assert.deepEqual(rows[0], { id: "a", x: 1 })
  })
})

describe("Batch 3 C2 — trade rooms home bootstrap", () => {
  beforeEach(() => {
    clearTradeRoomsHomeBootstrapCache()
    __resetTradeRoomsHomeBootstrapFlightsForTests()
  })

  it("registers rpc_v1_trade_rooms_home_bootstrap in versioning", () => {
    assert.equal(
      BackendV2RpcNames.tradeRoomsHome,
      "rpc_v1_trade_rooms_home_bootstrap"
    )
  })

  it("decodes minimal home bootstrap envelope", () => {
    const decoded = decodeTradeRoomsHomeBootstrapV1({
      meta: {
        contract_version: "v1",
        server_time: "2026-01-01T00:00:00Z",
        viewer_id: "u1",
      },
      data: {
        scope: "all",
        your_rooms: [{ id: "r1", name: "Room", member_count: 3 }],
        suggested: [],
        popular: [],
        suggested_next_cursor: null,
        popular_next_cursor: null,
      },
    })
    assert.equal(decoded.data.your_rooms[0]?.id, "r1")
    assert.equal(decoded.data.your_rooms[0]?.member_count, 3)
  })

  it("cache is scoped per viewer and discovery cursor", () => {
    const fixture = decodeTradeRoomsHomeBootstrapV1({
      meta: { contract_version: "v1", server_time: "t", viewer_id: "u1" },
      data: {
        scope: "all",
        your_rooms: [],
        suggested: [],
        popular: [],
        suggested_next_cursor: null,
        popular_next_cursor: null,
      },
    })
    const keyA = tradeRoomsHomeBootstrapCacheKey({
      userId: "u1",
      scope: "all",
    })
    const keyB = tradeRoomsHomeBootstrapCacheKey({
      userId: "u2",
      scope: "all",
    })
    writeTradeRoomsHomeBootstrapCache(keyA, "u1", fixture)
    assert.ok(readTradeRoomsHomeBootstrapCache(keyA))
    assert.equal(readTradeRoomsHomeBootstrapCache(keyB), null)
  })
})

describe("Batch 3 C2 — activity bootstrap repository contracts", () => {
  beforeEach(() => {
    clearActivityBootstrapCache()
    __resetActivityBootstrapFlightsForTests()
  })

  it("filter cache key distinguishes type filters", () => {
    const a = activityBootstrapFilterCacheKey({ types: ["like", "follow"] })
    const b = activityBootstrapFilterCacheKey({ types: ["follow", "like"] })
    assert.equal(a, b)
    const c = activityBootstrapFilterCacheKey({ types: ["like"] })
    assert.notEqual(a, c)
  })

  it("activity fixture decodes through shared contract", () => {
    decodeActivityBootstrapV1(JSON.parse(JSON.stringify(activityBootstrapFixture)))
  })

  it("activity cache key includes cursor and filter", () => {
    const key = activityBootstrapCacheKey({
      userId: "u1",
      cursor: "c1",
      filterKey: "all",
    })
    assert.match(key, /^u1\|c1\|/)
  })
})

describe("Batch 3 C2 — room live subscription registry", () => {
  beforeEach(() => {
    clearRoomLiveSubscriptionsForViewer("viewer-1")
    clearRoomLiveSubscriptionsForViewer("viewer-2")
  })

  it("uses stable room-live topic names", () => {
    assert.equal(roomLiveChannelTopic("abc"), "room-live-abc")
  })

  it("rejects duplicate acquire for same viewer and room", () => {
    const first = acquireRoomLiveSubscription({
      viewerId: "viewer-1",
      roomId: "room-1",
    })
    assert.equal(first.ok, true)
    const second = acquireRoomLiveSubscription({
      viewerId: "viewer-1",
      roomId: "room-1",
    })
    assert.equal(second.ok, false)
    if (first.ok) first.release()
    assert.equal(countActiveRoomLiveSubscriptions("viewer-1"), 0)
  })

  it("clears all topics for viewer on logout", () => {
    const a = acquireRoomLiveSubscription({
      viewerId: "viewer-2",
      roomId: "r-a",
    })
    const b = acquireRoomLiveSubscription({
      viewerId: "viewer-2",
      roomId: "r-b",
    })
    assert.ok(a.ok && b.ok)
    clearRoomLiveSubscriptionsForViewer("viewer-2")
    assert.equal(countActiveRoomLiveSubscriptions("viewer-2"), 0)
  })
})

describe("Batch 3 C2-002 — voice/broadcast source contracts (no external calls)", () => {
  it("preserves protected broadcast BFF route modules", () => {
    const broadcastDir = path.join(
      process.cwd(),
      "app/api/livekit/broadcast"
    )
    const required = [
      "token/route.ts",
      "obs/credentials/route.ts",
      "obs/revoke/route.ts",
      "status/route.ts",
      "stop/route.ts",
    ]
    for (const rel of required) {
      assert.ok(
        fs.existsSync(path.join(broadcastDir, rel)),
        `missing ${rel}`
      )
    }
  })

  it("voice token route exists and is separate from broadcast token", () => {
    assert.ok(fs.existsSync(path.join(process.cwd(), "app/api/livekit/token/route.ts")))
    assert.ok(
      fs.existsSync(
        path.join(process.cwd(), "app/api/livekit/broadcast/token/route.ts")
      )
    )
  })
})