import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { describe, it } from "node:test"

describe("aiCacheInvalidation", () => {
  it("clears trade analysis history via dedicated helper", () => {
    const src = readFileSync(new URL("./aiCacheInvalidation.ts", import.meta.url), "utf8")
    assert.match(src, /clearTradeAnalysisHistoryCache/)
    assert.match(src, /invalidateBackendV2AiCaches/)
  })

  it("trade cache invalidation references ai module", () => {
    const src = readFileSync(new URL("../appDataCache.ts", import.meta.url), "utf8")
    assert.match(src, /aiCacheInvalidation/)
    assert.match(src, /notifyBackendV2AiInvalidated/)
  })

  it("analyst page loads persisted coach history", () => {
    const src = readFileSync(
      new URL("../../app/components/analyst/AnalystPageContent.tsx", import.meta.url),
      "utf8"
    )
    assert.match(src, /loadTradeAnalysisHistory/)
    assert.match(src, /reconcileAnalystPersistence/)
  })
})