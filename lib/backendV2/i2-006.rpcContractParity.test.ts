import assert from "node:assert/strict"
import { execSync } from "node:child_process"
import { describe, it } from "node:test"
import { resolve } from "node:path"

describe("I2-006 rpc contract parity script", () => {
  it("reports web Backend V2 RPC names as subset of iOS registry", () => {
    const out = execSync(
      'node "supabase/staging/scripts/i2-006-rpc-contract-parity.mjs"',
      { cwd: resolve(import.meta.dirname, "../.."), encoding: "utf8" }
    )
    const report = JSON.parse(out) as {
      ok: boolean
      web_only: string[]
      shared_count: number
    }
    assert.equal(report.ok, true)
    assert.deepEqual(report.web_only, [])
    assert.ok(report.shared_count >= 30)
  })
})