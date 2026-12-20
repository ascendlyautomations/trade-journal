import assert from "node:assert/strict"
import test from "node:test"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

const galleryCssPath = fileURLToPath(
  new URL(
    "../app/components/profile/profileV2Galleries.css",
    import.meta.url
  )
)

test("mobile profile trade grid enforces equal cell and square media sizing", () => {
  const css = readFileSync(galleryCssPath, "utf8")
  assert.match(css, /tt-profile-v2-trade-grid-compact[\s\S]*repeat\(3, minmax\(0, 1fr\)\)/)
  assert.match(css, /\.tt-profile-v2-trade-grid-cell[\s\S]*width:\s*100%/)
  assert.match(css, /\.tt-profile-v2-trade-grid-tile[\s\S]*width:\s*100%/)
  assert.match(css, /tt-profile-v2-trade-grid-tile-media--shot[\s\S]*aspect-ratio:\s*1\s*\/\s*1/)
  assert.match(css, /tt-profile-v2-trade-grid-tile-placeholder[\s\S]*position:\s*absolute/)
  assert.match(css, /tt-profile-v2-trade-grid-tile-footer[\s\S]*min-height:/)
})