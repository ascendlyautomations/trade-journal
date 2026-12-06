import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { describe, it } from "node:test"

describe("e2ToolsCacheInvalidation wiring", () => {
  it("invalidates backtest and vault caches from trade invalidation", () => {
    const src = readFileSync(new URL("../appDataCache.ts", import.meta.url), "utf8")
    assert.match(src, /e2ToolsCacheInvalidation/)
    assert.match(src, /notifyBackendV2ToolsInvalidated/)
  })

  it("backtest page uses bounded owner trade cache loader", () => {
    const src = readFileSync(
      new URL("../../app/backtest/page.tsx", import.meta.url),
      "utf8"
    )
    assert.match(src, /loadBacktestLabOwnerTrades/)
  })

  it("vault preview hydration uses session cache", () => {
    const src = readFileSync(
      new URL("../vault/vaultContentPreview.ts", import.meta.url),
      "utf8"
    )
    assert.match(src, /getVaultPreviewCache/)
  })
})