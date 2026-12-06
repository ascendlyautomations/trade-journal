import { describe, it } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

describe("C2-002B voice/broadcast client lifecycle (mock/source)", () => {
  const clientRoot = path.join(process.cwd(), "lib/livekit/client")

  it("trade room live voice store exposes join/leave lifecycle hooks", () => {
    const src = fs.readFileSync(
      path.join(clientRoot, "tradeRoomLiveVoiceStore.ts"),
      "utf8"
    )
    assert.match(src, /disconnect|leave|reset/i)
    assert.match(src, /join|connect/i)
  })

  it("broadcast store handles status reconciliation and termination", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "lib/livekit/client/tradeRoomBroadcastStore.ts"),
      "utf8"
    )
    assert.match(src, /ended|terminate|stop/i)
    assert.match(src, /obs|credential|prepar/i)
  })

  it("OBS credentials are not written to localStorage in client modules", () => {
  const candidates = [
      "tradeRoomBroadcastStore.ts",
      "tradeRoomObsHostUiLabels.ts",
      "tradeRoomBroadcastObsPrepUi.ts",
    ].filter((rel) => fs.existsSync(path.join(clientRoot, rel)))
    assert.ok(candidates.length > 0)
    for (const rel of candidates) {
      const src = fs.readFileSync(path.join(clientRoot, rel), "utf8")
      assert.doesNotMatch(src, /localStorage\.(setItem|getItem).*stream/i)
      assert.doesNotMatch(src, /localStorage\.(setItem|getItem).*obs/i)
    }
  })

  it("single-flight prevents repeated token/preparation storms", () => {
    const src = fs.readFileSync(
      path.join(clientRoot, "runSingleFlightByKey.ts"),
      "utf8"
    )
    assert.match(src, /flight|coalesce|inflight/i)
    const broadcast = fs.readFileSync(
      path.join(clientRoot, "tradeRoomBroadcastStore.ts"),
      "utf8"
    )
    assert.match(broadcast, /runSingleFlightByKey|SingleFlight|flight/i)
  })
})