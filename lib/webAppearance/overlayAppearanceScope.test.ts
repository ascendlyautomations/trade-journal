import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { join } from "node:path"

const repoRoot = join(import.meta.dirname, "..", "..")

test("authenticatedAppearance remaps legacy surfaces inside portaled overlay shells", () => {
  const css = readFileSync(join(repoRoot, "app/authenticatedAppearance.css"), "utf8")
  assert.match(
    css,
    /\.tt-pres-overlay-panel,\s*\n\s*\.tt-pres-overlay-sheet,\s*\n\s*\.tt-pres-overlay-popover/
  )
})

test("overlay presentation canvas is wired from the app root layout", () => {
  const layout = readFileSync(join(repoRoot, "app/AppRootLayout.tsx"), "utf8")
  assert.match(layout, /overlayPresentationCanvas\.css/)
})