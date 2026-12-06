import assert from "node:assert/strict"
import test from "node:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"

const provider = readFileSync(resolve("lib/UserProfileProvider.tsx"), "utf8")

test("logout clears main messaging, extended tools, and Batch 3 room/activity caches", () => {
  assert.match(provider, /loadGeneration \+= 1/)
  assert.match(provider, /resetMessagingRealtimeSession/)
  assert.match(provider, /invalidateBackendV2Batch4Caches/)
  assert.match(provider, /clearActivityBootstrapCache/)
  assert.match(provider, /clearTradeRoomsHomeBootstrapCache/)
  assert.match(provider, /clearRoomCommunityCachesOnLogout/)
  assert.match(provider, /clearMessagingBootstrapCache/)
  assert.match(provider, /clearConversationThreadCache/)
})

test("room RPC auth errors include messaging and room membership signals", () => {
  const compat = readFileSync(resolve("lib/backendV2/roomRpcCompat.ts"), "utf8")
  assert.match(compat, /not_participant/)
  assert.match(compat, /room_access_denied/)
})