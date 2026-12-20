import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  DESKTOP_APP_SHELL_MIN_WIDTH_PX,
  MOBILE_WEB_SHELL_MAX_WIDTH_PX,
} from "./mobileWebShellBreakpoint.ts"

describe("mobile web shell breakpoint policy", () => {
  it("uses a contiguous 1024px desktop handoff", () => {
    assert.equal(MOBILE_WEB_SHELL_MAX_WIDTH_PX + 1, DESKTOP_APP_SHELL_MIN_WIDTH_PX)
    assert.equal(DESKTOP_APP_SHELL_MIN_WIDTH_PX, 1024)
  })
})