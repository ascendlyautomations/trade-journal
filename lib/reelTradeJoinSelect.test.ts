import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"

const dir = dirname(fileURLToPath(import.meta.url))

describe("REEL_TRADE_JOIN_SELECT", () => {
  it("stays within invoker column grants on public.trades", () => {
    const src = readFileSync(join(dir, "reels.ts"), "utf8")
    const match = src.match(
      /export const REEL_TRADE_JOIN_SELECT =\s*\n?\s*"([^"]+)"/
    )
    assert.ok(match?.[1], "REEL_TRADE_JOIN_SELECT string not found")
    const cols = new Set(match[1].split(",").map((c) => c.trim()))
    assert.ok(!cols.has("realized_rr"))
    for (const required of [
      "id",
      "public_description",
      "is_public",
      "ticker",
      "direction",
      "pnl",
      "rr",
      "points",
      "contracts",
      "entry_time",
      "exit_time",
    ]) {
      assert.ok(cols.has(required), `missing ${required}`)
    }
  })
})