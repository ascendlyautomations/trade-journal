import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { deriveCustomAppearanceCssVars } from "./deriveTokens.ts"
import { defaultCustomPalette } from "./customPalette.ts"

describe("primary accent contract", () => {
  it("custom derivation aliases accent-fill to accent", () => {
    const derived = deriveCustomAppearanceCssVars(
      defaultCustomPalette("dark"),
      "dark",
    )
    assert.equal(derived["--tt-accent-fill"], "var(--tt-accent)")
    assert.equal(derived["--tt-accent"], defaultCustomPalette("dark").accent)
    assert.equal(derived["--accent"], derived["--tt-accent"])
  })

  it("web-v2-appearance defines accent-fill alias on root selector", () => {
    const css = readFileSync(
      join(process.cwd(), "app/web-v2-appearance.css"),
      "utf8",
    )
    assert.match(
      css,
      /html\[data-tt-appearance\]\s*\{[\s\S]*--tt-accent-fill:\s*var\(--tt-accent\)/,
    )
    assert.match(
      css,
      /\.tt-v2-btn-primary\s*\{[\s\S]*background:\s*var\(--tt-accent\)/,
    )
  })

  it("authenticatedAppearance does not redefine preset accent on light", () => {
    const css = readFileSync(
      join(process.cwd(), "app/authenticatedAppearance.css"),
      "utf8",
    )
    const lightBlock = css.match(
      /html\[data-tt-appearance="light"\]\s*\{([^}]*)\}/,
    )?.[1]
    assert.ok(lightBlock)
    assert.doesNotMatch(lightBlock, /--tt-accent:/)
    assert.doesNotMatch(lightBlock, /--tt-accent-fill:/)
  })
})