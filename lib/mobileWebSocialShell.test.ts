import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { MOBILE_WEB_SOCIAL_DESKTOP_ONLY, MOBILE_WEB_SOCIAL_ONLY } from "./mobileWebSocialShell.ts"

describe("mobileWebSocialShell", () => {
  it("uses lg breakpoint for social layout splits", () => {
    assert.equal(MOBILE_WEB_SOCIAL_ONLY, "lg:hidden")
    assert.equal(MOBILE_WEB_SOCIAL_DESKTOP_ONLY, "hidden lg:block")
  })
})