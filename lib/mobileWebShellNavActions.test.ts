import assert from "node:assert/strict"
import test from "node:test"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

test("shell nav actions render notifications before hamburger", () => {
  const path = fileURLToPath(
    new URL("../app/components/mobile/MobileWebShellNavActions.tsx", import.meta.url)
  )
  const source = readFileSync(path, "utf8")
  const bellIdx = source.indexOf("NotificationBellButton")
  const menuIdx = source.indexOf('aria-label={menuOpen ? "Close menu" : "Open menu"}')
  assert.ok(bellIdx >= 0 && menuIdx >= 0)
  assert.ok(bellIdx < menuIdx)
})