import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  readAnalyticsDashboardV3Cache,
  writeAnalyticsDashboardV3Cache,
} from "./analyticsDashboardV3Cache.ts"
import { invalidateBackendV2AnalyticsCaches } from "./analyticsCacheInvalidation.ts"
import { decodeAnalyticsDashboardBootstrapV3 } from "./analyticsDashboardV3Contracts.ts"

const minimalBootstrap = decodeAnalyticsDashboardBootstrapV3({
  meta: {
    contract_version: "v1",
    server_time: "2026-01-01T00:00:00Z",
    viewer_id: "u1",
  },
  data: {
    as_of_et: "2026-01-01",
    presets: {},
    accounts: [],
  },
})

describe("invalidateBackendV2AnalyticsCaches", () => {
  it("clears dashboard V3 cache for user", () => {
    writeAnalyticsDashboardV3Cache("u1", minimalBootstrap)
    assert.ok(readAnalyticsDashboardV3Cache("u1"))
    invalidateBackendV2AnalyticsCaches("u1")
    assert.equal(readAnalyticsDashboardV3Cache("u1"), null)
  })
})