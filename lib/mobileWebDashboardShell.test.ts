import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { describe, it } from "node:test"
import { join } from "node:path"
import { MOBILE_WEB_SHELL_MAX_WIDTH_PX } from "./mobileWebShellBreakpoint.ts"

describe("mobileWebDashboardShell", () => {
  it("scopes mobile dashboard CSS to the coordinated shell breakpoint", () => {
    const css = readFileSync(
      join(process.cwd(), "app/(app)/dashboard/dashboardMobileWeb.css"),
      "utf8"
    )
    assert.match(css, new RegExp(`max-width:\\s*${MOBILE_WEB_SHELL_MAX_WIDTH_PX}px`))
    assert.doesNotMatch(css, /max-width:\s*767px/)
  })
})