import assert from "node:assert/strict"
import test from "node:test"
import { deriveCustomAppearanceCssVars } from "./deriveTokens.ts"
import type { CustomAppearancePalette } from "./customPalette.ts"
import {
  TT_FINANCIAL_NEGATIVE_CLASS,
  TT_FINANCIAL_POSITIVE_CLASS,
  TT_TEXT_PRIMARY_CLASS,
  TT_TEXT_SECONDARY_CLASS,
} from "./semanticColorContract.ts"

const diagnostic: CustomAppearancePalette = {
  page: "#b6cce2",
  surface: "#e5d1d1",
  accent: "#000000",
  text: "#ff0000",
  textSecondary: "#006aff",
  border: "#006eff",
  positive: "#058f38",
  negative: "#ff0000",
}

test("semantic contract class fragments reference tt tokens", () => {
  assert.match(TT_TEXT_PRIMARY_CLASS, /--tt-text/)
  assert.match(TT_TEXT_SECONDARY_CLASS, /--tt-text-secondary/)
  assert.match(TT_FINANCIAL_POSITIVE_CLASS, /--tt-positive/)
  assert.match(TT_FINANCIAL_NEGATIVE_CLASS, /--tt-negative/)
})

test("diagnostic palette propagates profit and primary text in derive", () => {
  const vars = deriveCustomAppearanceCssVars(diagnostic, "dark")
  assert.equal(vars["--tt-positive"], "#058f38")
  assert.equal(vars["--tt-negative"], "#ff0000")
  assert.ok(vars["--tt-text"]?.startsWith("#"))
  assert.equal(vars["--tt-page"], diagnostic.page)
})