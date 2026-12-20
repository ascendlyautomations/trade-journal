import assert from "node:assert/strict"
import test from "node:test"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { MOBILE_WEB_SHELL_MEDIA } from "@/lib/mobileWebShellBreakpoint.ts"

test("contextual tour opens mobile nav at the coordinated shell breakpoint", () => {
  const path = fileURLToPath(new URL("./navMenuBridge.ts", import.meta.url))
  const source = readFileSync(path, "utf8")
  assert.match(source, /MOBILE_WEB_SHELL_MEDIA/)
  assert.doesNotMatch(source, /max-width:\s*767px/)
  assert.equal(MOBILE_WEB_SHELL_MEDIA, "(max-width: 1023px)")
})