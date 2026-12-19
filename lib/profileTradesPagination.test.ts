import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  PROFILE_TRADES_PAGE_SIZE_DESKTOP,
  PROFILE_TRADES_PAGE_SIZE_MOBILE,
  resolveProfileTradesPageSize,
} from "../app/components/profile/profileTradesPagination.ts"
import { MOBILE_WEB_SHELL_MEDIA } from "./mobileWebShellBreakpoint.ts"

describe("profileTradesPagination", () => {
  it("uses mobile shell media query", () => {
    assert.equal(MOBILE_WEB_SHELL_MEDIA, "(max-width: 1023px)")
  })

  it("defaults to desktop page size without window", () => {
    assert.equal(resolveProfileTradesPageSize(), PROFILE_TRADES_PAGE_SIZE_DESKTOP)
  })

  it("exposes distinct mobile and desktop sizes", () => {
    assert.ok(PROFILE_TRADES_PAGE_SIZE_MOBILE > PROFILE_TRADES_PAGE_SIZE_DESKTOP)
  })
})