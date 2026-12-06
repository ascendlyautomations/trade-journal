import { describe, it } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

describe("Batch 3 C2 — consumer integration (source)", () => {
  it("community page wires member rooms home bootstrap", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "app/community/page.tsx"),
      "utf8"
    )
    assert.match(src, /fetchMemberRoomsForCommunity/)
    assert.match(src, /loadRoomMessagesFirstPage/)
    assert.match(src, /loadOlderRoomMessagesPage/)
    assert.match(src, /viewerId:\s*user\?\.id/)
    assert.match(src, /invalidateRoomCommunityOnMembershipChange/)
  })

  it("notifications page wires activity bootstrap behind flag", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "app/notifications/page.tsx"),
      "utf8"
    )
    assert.match(src, /loadInboxNotificationsForUser/)
    assert.match(src, /isBackendV2Enabled\("activity"\)/)
  })

  it("UserProfileProvider clears Batch 3 caches on logout", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "lib/UserProfileProvider.tsx"),
      "utf8"
    )
    assert.match(src, /clearActivityBootstrapCache/)
    assert.match(src, /clearTradeRoomsHomeBootstrapCache/)
    assert.match(src, /clearRoomCommunityCachesOnLogout/)
  })

  it("communityRoomLiveChannel delegates to refcount hub", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "lib/communityRoomLiveChannel.ts"),
      "utf8"
    )
    assert.match(src, /acquireCommunityRoomLiveChannel/)
  })

  it("popular rooms panel can use home bootstrap discovery", () => {
    const src = fs.readFileSync(
      path.join(
        process.cwd(),
        "app/components/dashboard/PopularTradeRoomsPanel.tsx"
      ),
      "utf8"
    )
    assert.match(src, /fetchPopularTradeRoomsViaHomeBootstrap/)
  })
})