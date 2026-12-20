import assert from "node:assert/strict"
import test from "node:test"
import { contrastRatio, parseHexColor } from "./colorMath.ts"
import { deriveCustomAppearanceCssVars } from "./deriveTokens.ts"
import { defaultCustomPalette } from "./customPalette.ts"
import {
  parseWebAppearancePreferences,
  sanitizeCustomPalette,
} from "./validate.ts"

test("rejects arbitrary css in preferences", () => {
  const bad = parseWebAppearancePreferences({
    version: 1,
    mode: "custom",
    custom: {
      basePreset: "dark",
      tokens: {
        page: "red",
        surface: "#151b22",
        accent: "#4ec4e0",
        text: "#eef1f4",
        textSecondary: "#b4bfcc",
        border: "#2a3441",
        positive: "#3ddc97",
        negative: "#ff7b72",
      },
    },
  })
  assert.equal(bad.custom.tokens.page, defaultCustomPalette("dark").page)
})

test("custom mode derives accent button contrast", () => {
  const vars = deriveCustomAppearanceCssVars(defaultCustomPalette("dark"), "dark")
  const accent = parseHexColor(vars["--tt-accent"]!)!
  const onAccent = parseHexColor(vars["--tt-on-accent"]!)!
  assert.ok(contrastRatio(accent, onAccent) >= 4.5)
})

test("sanitize drops unknown keys", () => {
  const palette = sanitizeCustomPalette(
    { page: "#111111", extra: "url(javascript:1)" },
    "light",
  )
  assert.equal(palette.page, "#111111")
  assert.equal((palette as Record<string, string>).extra, undefined)
})