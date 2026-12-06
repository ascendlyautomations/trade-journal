import { describe, it } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { BackendV2RpcError } from "./rpcClient.ts"
import {
  isBackendV2AuthorizationError,
  isRoomBootstrapRpcUnavailable,
} from "./roomRpcCompat.ts"
import {
  tradeRoomsHomeBootstrapCacheKey,
  writeTradeRoomsHomeBootstrapCache,
  readTradeRoomsHomeBootstrapCache,
  clearTradeRoomsHomeBootstrapCache,
} from "./tradeRoomsHomeBootstrapCache.ts"
import { decodeTradeRoomsHomeBootstrapV1 } from "./tradeRoomsHomeContracts.ts"

const minimalHomeBootstrap = decodeTradeRoomsHomeBootstrapV1({
  meta: {
    contract_version: "v1",
    server_time: new Date().toISOString(),
    viewer_id: "u-a",
  },
  data: {
    your_rooms: [],
    suggested: [],
    popular: [],
    next_suggested_cursor: null,
    next_popular_cursor: null,
  },
})

describe("C2 fallback safety — authorization errors", () => {
  it("classifies Postgres / PostgREST auth denials", () => {
    assert.equal(
      isBackendV2AuthorizationError(
        new BackendV2RpcError("42501", "not_authenticated", "rpc")
      ),
      true
    )
    assert.equal(
      isBackendV2AuthorizationError(
        new BackendV2RpcError("PGRST301", "JWT expired", "rpc")
      ),
      true
    )
    assert.equal(
      isBackendV2AuthorizationError(
        new BackendV2RpcError("PGRST202", "function missing", "rpc")
      ),
      false
    )
  })

  it("missing RPC is not treated as authorization failure", () => {
    const err = new BackendV2RpcError(
      "PGRST202",
      "Could not find rpc_v1_room_bootstrap",
      "rpc_v1_room_bootstrap"
    )
    assert.equal(isBackendV2AuthorizationError(err), false)
    assert.equal(isRoomBootstrapRpcUnavailable(err), true)
  })
})

describe("C2 fallback safety — trade rooms home consumers", () => {
  it("member list rethrows auth errors before legacy sidebar fallback", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "lib/backendV2/tradeRoomsHomeMemberRooms.ts"),
      "utf8"
    )
    assert.match(src, /isBackendV2AuthorizationError\(err\)\) throw err/)
    assert.match(src, /falling back to legacy member rooms/)
  })

  it("popular discovery rethrows auth errors before legacy discovery", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "lib/backendV2/tradeRoomsHomeDiscovery.ts"),
      "utf8"
    )
    assert.match(src, /isBackendV2AuthorizationError\(err\)\) throw err/)
  })
})

describe("C2 fallback safety — activity and room bootstrap repositories", () => {
  it("activity repository blocks auth errors from legacy SELECT fallback", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "lib/backendV2/activityBootstrapRepository.ts"),
      "utf8"
    )
    assert.match(src, /isBackendV2AuthorizationError\(err\)\) throw err/)
    assert.match(src, /ACTIVITY_LEGACY_WEB_CAP = 200/)
  })

  it("room bootstrap does not legacy-fallback on generic RPC errors (only unavailable)", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "lib/backendV2/roomBootstrapRepository.ts"),
      "utf8"
    )
    assert.match(src, /isRoomBootstrapRpcUnavailable\(err\)/)
    assert.doesNotMatch(
      src,
      /isRoomBootstrapRpcUnavailable[\s\S]{0,120}isBackendV2AuthorizationError/
    )
    const catchBlock = src.slice(src.indexOf("} catch (err) {"), src.indexOf("} catch (err) {") + 800)
    assert.match(catchBlock, /throw err/)
  })

  it("notifications page does not double-fetch legacy 200 when activity flag ON fails", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "app/notifications/page.tsx"),
      "utf8"
    )
    const start = src.indexOf(
      'const useActivityBootstrap = isBackendV2Enabled("activity")'
    )
    const end = src.indexOf("return\n    }\n\n    const { data, error }", start)
    assert.ok(start >= 0 && end > start)
    const bootstrapBranch = src.slice(start, end)
    assert.match(bootstrapBranch, /loadInboxNotificationsForUser/)
    assert.match(bootstrapBranch, /setLoadError\(/)
    assert.doesNotMatch(bootstrapBranch, /\.from\("notifications"\)/)
  })
})

describe("C2 fallback safety — cache and subscription isolation", () => {
  it("trade rooms home cache keys are scoped per user", () => {
    clearTradeRoomsHomeBootstrapCache()
    const keyA = tradeRoomsHomeBootstrapCacheKey({
      userId: "user-a",
      scope: "all",
    })
    const keyB = tradeRoomsHomeBootstrapCacheKey({
      userId: "user-b",
      scope: "all",
    })
    assert.notEqual(keyA, keyB)
    writeTradeRoomsHomeBootstrapCache(keyA, "user-a", minimalHomeBootstrap)
    assert.ok(readTradeRoomsHomeBootstrapCache(keyA))
    assert.equal(readTradeRoomsHomeBootstrapCache(keyB), null)
    clearTradeRoomsHomeBootstrapCache("user-a")
    assert.equal(readTradeRoomsHomeBootstrapCache(keyA), null)
  })

  it("live channel hub keys include viewer id (source)", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "lib/backendV2/roomLiveChannelHub.ts"),
      "utf8"
    )
    assert.match(src, /function hubKey\(viewerId: string, roomId: string\)/)
    assert.match(src, /clearCommunityRoomLiveChannelsForViewer/)
  })
})