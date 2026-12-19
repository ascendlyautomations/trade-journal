import assert from "node:assert/strict"
import test from "node:test"
import { deriveCustomAppearanceCssVars } from "./deriveTokens.ts"
import {
  DIAGNOSTIC_PALETTE_V1,
  DIAGNOSTIC_PALETTE_V2,
} from "./diagnosticPalettes.ts"

test("diagnostic v2 keeps primary text and loss visually distinct after derive", () => {
  const vars = deriveCustomAppearanceCssVars(DIAGNOSTIC_PALETTE_V2, "dark")
  assert.notEqual(vars["--tt-text"], vars["--tt-negative"])
  assert.equal(vars["--tt-positive"], DIAGNOSTIC_PALETTE_V2.positive)
})

test("diagnostic v1 may alias primary and loss (legacy)", () => {
  const vars = deriveCustomAppearanceCssVars(DIAGNOSTIC_PALETTE_V1, "dark")
  assert.equal(vars["--tt-negative"], DIAGNOSTIC_PALETTE_V1.negative)
})