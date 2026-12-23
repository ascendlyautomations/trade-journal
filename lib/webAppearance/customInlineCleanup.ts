import {
  clearAppliedCssVars,
  deriveCustomAppearanceCssVars,
  type DerivedAppearanceCssVars,
} from "./deriveTokens.ts"
import { readDerivedCustomVars } from "./preferences.ts"
import type { WebAppearancePreferencesV1 } from "./types.ts"

/** All CSS custom properties custom mode may set on `document.documentElement`. */
export function customAppearanceCssVarsForCleanup(
  prefs: WebAppearancePreferencesV1,
): DerivedAppearanceCssVars {
  const fromPrefs = deriveCustomAppearanceCssVars(
    prefs.custom.tokens,
    prefs.custom.basePreset,
  )
  const cached = readDerivedCustomVars()
  if (!cached) return fromPrefs
  return { ...fromPrefs, ...cached }
}

export function clearCustomAppearanceInlineTokens(
  root: HTMLElement,
  prefs: WebAppearancePreferencesV1,
) {
  const vars = customAppearanceCssVarsForCleanup(prefs)
  clearAppliedCssVars(root, vars)
}