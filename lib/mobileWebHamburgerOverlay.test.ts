import assert from "node:assert/strict"
import test from "node:test"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

test("hamburger overlay keeps chrome between navbar and tab bar", () => {
  const path = fileURLToPath(
    new URL(
      "../app/components/mobile/MobileWebHamburgerOverlay.tsx",
      import.meta.url
    )
  )
  const source = readFileSync(path, "utf8")
  assert.match(source, /app-header-offset/)
  assert.match(source, /app-tab-bar-offset/)
  assert.match(source, /overflow-y-auto/)
})