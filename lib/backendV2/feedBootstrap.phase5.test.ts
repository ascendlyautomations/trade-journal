import { describe, it, beforeEach } from "node:test"
import { isBackendV2Enabled, resolveBackendV2Flag, __setBackendV2FlagForTests, __resetBackendV2FlagsForTests, } from "./flags.ts"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

import { fileURLToPath } from "node:url"
const __dirname = path.dirname(fileURLToPath(import.meta.url))

describe("Backend V2 feed cutover (Phase 5)", () => {
  beforeEach(() => {
    __resetBackendV2FlagsForTests()
  })

  it("feed flag OFF is the gate that skips rpc_v1_feed_bootstrap", () => {
    __setBackendV2FlagForTests("feed", false)
    const resolved = resolveBackendV2Flag("feed")
    assert.equal(resolved.enabled, false)
    assert.equal(isBackendV2Enabled("feed"), false)
  })

  it("feed flag ON enables the RPC cutover path", () => {
    __setBackendV2FlagForTests("feed", true)
    assert.equal(isBackendV2Enabled("feed"), true)
    assert.equal(resolveBackendV2Flag("feed").source, "test")
  })

  it("feed page wires loadPosts through isBackendV2Enabled(feed) before REST", () => {
    const pagePath = path.join(
      __dirname,
      "../../app/(app)/feed/page.tsx"
    )
    const src = fs.readFileSync(pagePath, "utf8")
    assert.match(src, /isBackendV2Enabled\("feed"\)/)
    assert.match(src, /loadFeedBootstrapForUser/)
    assert.match(src, /topUpMergedFeedBuffer/)
    // In loadPosts, RPC path must run before legacy merged REST fan-out.
    const rpcLoadIdx = src.indexOf("loadFeedBootstrapForUser(supabase")
    const restIdx = src.indexOf("topUpMergedFeedBuffer(supabase")
    const scopePreflightIdx = src.indexOf(
      "await fetchFollowingIds(supabase, userId)"
    )
    const engagementIdx = src.indexOf("await loadEngagementForPosts(")
    assert.ok(rpcLoadIdx > 0, "expected loadFeedBootstrapForUser call")
    assert.ok(restIdx > rpcLoadIdx, "REST fan-out must remain after RPC gate")
    assert.ok(
      scopePreflightIdx > 0 && scopePreflightIdx < rpcLoadIdx,
      "Following scope must be resolved before the first Feed bootstrap"
    )
    assert.ok(
      engagementIdx > restIdx,
      "engagement fallback must stay on the legacy path after the V2 return"
    )
    const dedupeAfterRpc = src.indexOf("dedupeFeedItems", rpcLoadIdx)
    assert.ok(
      dedupeAfterRpc > rpcLoadIdx && dedupeAfterRpc < restIdx,
      "V2 pagination must dedupe appended items before legacy REST fan-out"
    )
    const engMapsIdx = src.indexOf("feedBootstrapEngagementMaps(bootstrap)")
    assert.ok(
      engMapsIdx > rpcLoadIdx && engMapsIdx < restIdx,
      "V2 path must hydrate engagement from bootstrap without loadEngagementForPosts"
    )
  })
})
export {}
