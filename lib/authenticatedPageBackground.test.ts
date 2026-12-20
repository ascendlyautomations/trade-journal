import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, it } from "node:test"

const ROOT = join(import.meta.dirname, "..")

/** Legacy marketing gradient applied per-route in OG (removed in favor of --tt-page). */
const LEGACY_OG_PAGE_GRADIENT =
  /#0f172a\s+0%,\s*#1e3a8a\s+45%,\s*#065f46\s+100%/

const V2_CANVAS_CSS = [
  "app/components/withdrawals/withdrawalsV2Canvas.css",
  "app/components/profile/profileV2Canvas.css",
  "app/components/import/importV2Canvas.css",
  "app/components/achievements/achievementsV2Canvas.css",
  "app/components/streaks/streaksV2Canvas.css",
  "app/components/analyst/analystV2Canvas.css",
  "app/(app)/messages/messagesGlassTheme.css",
  "app/utilityDesktopTheme.css",
]

describe("authenticated OG page backgrounds", () => {
  it("does not reintroduce the legacy blue-green page gradient in v2 route CSS", () => {
    for (const rel of V2_CANVAS_CSS) {
      const src = readFileSync(join(ROOT, rel), "utf8")
      assert.doesNotMatch(src, LEGACY_OG_PAGE_GRADIENT, rel)
    }
  })

  it("sets solid html background for TradeTraxs OG appearance", () => {
    const auth = readFileSync(join(ROOT, "app/authenticatedAppearance.css"), "utf8")
    assert.match(
      auth,
      /html\[data-tt-appearance="og"\][\s\S]*background-color:\s*var\(--tt-page\)/
    )
    assert.match(auth, /html\[data-tt-appearance="og"\][\s\S]*background-image:\s*none/)
  })
})