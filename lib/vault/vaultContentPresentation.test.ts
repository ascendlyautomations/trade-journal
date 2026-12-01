import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { describe, it } from "node:test"

describe("vault content presentation (IMP-11A.2)", () => {
  it("contract: feed_post hydration uses trades_public_read fallback", () => {
    const src = readFileSync(
      new URL("./vaultContentPresentation.ts", import.meta.url),
      "utf8"
    )
    assert.match(src, /resolveSharedTradeRowForViewer/)
    assert.match(src, /buildVaultFeedPostPresentation/)
    assert.match(src, /trade_post/)
    assert.match(src, /Linked clip/)
  })

  it("contract: preview hydration passes viewer user id", () => {
    const home = readFileSync(
      new URL("../../app/components/vault/VaultHome.tsx", import.meta.url),
      "utf8"
    )
    assert.match(home, /hydrateVaultContentPreviews\(supabase, items, user\?\.id\)/)
  })

  it("contract: cards use presentation subline and linked badges", () => {
    const card = readFileSync(
      new URL(
        "../../app/components/vault/VaultItemGridCard.tsx",
        import.meta.url
      ),
      "utf8"
    )
    assert.match(card, /ready\?\.subline/)
    assert.match(card, /linkedBadges/)
    assert.match(card, /TradeScreenshotImage/)
  })
})