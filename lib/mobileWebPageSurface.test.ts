import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  MOBILE_WEB_EXPERIENCE_PAGE,
  MOBILE_WEB_SOCIAL_PAGE_SHELL,
} from "./mobileWebPageSurface.ts"

describe("mobileWebPageSurface tokens", () => {
  it("uses semantic CSS variables without hardcoded dark hex fallbacks", () => {
    for (const value of [MOBILE_WEB_SOCIAL_PAGE_SHELL, MOBILE_WEB_EXPERIENCE_PAGE]) {
      assert.match(value, /var\(--tt-surface\)/)
      assert.match(value, /var\(--tt-text\)/)
      assert.doesNotMatch(value, /#0[dD]1117/)
      assert.doesNotMatch(value, /#f0f3f6/)
    }
  })
})