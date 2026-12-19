import assert from "node:assert/strict"
import test from "node:test"
import {
  PRESENTATION_CARD_HEADING_CLASS,
  PRESENTATION_METRIC_LABEL_CLASS,
  PRESENTATION_PAGE_HEADING_CLASS,
  PRESENTATION_SECTION_HEADING_CLASS,
  PRESENTATION_SUBSECTION_HEADING_CLASS,
} from "./presentationRoles.ts"
import { stripSemanticColorClasses } from "./presentationClassMerge.ts"

test("heading roles use primary text token only", () => {
  for (const cls of [
    PRESENTATION_PAGE_HEADING_CLASS,
    PRESENTATION_SECTION_HEADING_CLASS,
    PRESENTATION_CARD_HEADING_CLASS,
    PRESENTATION_SUBSECTION_HEADING_CLASS,
  ]) {
    assert.match(cls, /--tt-text\)]/)
    assert.doesNotMatch(cls, /--tt-text-tertiary|--tt-text-muted|--tt-text-secondary/)
  }
})

test("metric label uses secondary text token", () => {
  assert.match(PRESENTATION_METRIC_LABEL_CLASS, /--tt-text-secondary\)]/)
})

test("stripSemanticColorClasses removes text color utilities", () => {
  const layout = stripSemanticColorClasses("mt-2 text-red-400 font-bold text-[color:var(--tt-text)]")
  assert.equal(layout, "mt-2 font-bold")
})