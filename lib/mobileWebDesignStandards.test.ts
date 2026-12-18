import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  MOBILE_WEB_DESIGN,
  MOBILE_WEB_INPUT_TEXT,
  MOBILE_WEB_SHELL_HIDE_DESKTOP,
} from "./mobileWebDesignStandards.ts"

describe("mobileWebDesignStandards", () => {
  it("aligns shell visibility with 1024px handoff", () => {
    assert.equal(MOBILE_WEB_SHELL_HIDE_DESKTOP, "lg:hidden")
  })

  it("uses 16px input text in mobile shell classes", () => {
    assert.match(MOBILE_WEB_INPUT_TEXT, /16px/)
  })

  it("documents touch and spacing minimums", () => {
    assert.ok(MOBILE_WEB_DESIGN.minTouchPx >= 44)
    assert.ok(MOBILE_WEB_DESIGN.inputFontPx >= 16)
    assert.ok(MOBILE_WEB_DESIGN.pagePaddingPx >= 12)
  })
})