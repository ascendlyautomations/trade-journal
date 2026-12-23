import assert from "node:assert/strict"
import test from "node:test"
import {
  OVERLAY_DATE_FIELD_CLASS,
  OVERLAY_FIELD_INPUT_CLASS,
  OVERLAY_OPTION_BUTTON_BASE,
  OVERLAY_PANEL_CLASS,
  OVERLAY_SHEET_PANEL_CLASS,
} from "./overlayPresentation.ts"

test("overlay presentation classes use semantic tokens not legacy navy", () => {
  for (const cls of [OVERLAY_PANEL_CLASS, OVERLAY_SHEET_PANEL_CLASS, OVERLAY_DATE_FIELD_CLASS]) {
    assert.match(cls, /--tt-surface/)
    assert.match(cls, /--tt-text|--tt-border/)
    assert.doesNotMatch(cls, /#0b1f3a|#0f172a|#0b2345/)
  }
  assert.match(OVERLAY_OPTION_BUTTON_BASE, /tt-pres-overlay-option/)
  assert.doesNotMatch(OVERLAY_OPTION_BUTTON_BASE, /bg-white\/10|text-white/)
  assert.match(OVERLAY_FIELD_INPUT_CLASS, /tt-pres-overlay-field/)
})