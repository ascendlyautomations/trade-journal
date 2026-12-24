import {
  appearanceVarsForPreferences,
  readDerivedAppearanceVars,
} from "./preferences.ts"
import { clearAllAppliedAppearanceVars, clearAppliedCssVars } from "./deriveTokens.ts"
import type { WebAppearancePreferencesV1 } from "./types.ts"

/** All CSS custom properties any appearance mode may set on `document.documentElement`. */
export function appearanceCssVarsForCleanup(
  prefs: WebAppearancePreferencesV1,
): Record<string, string> {
  const fromPrefs = appearanceVarsForPreferences(prefs)
  const cached = readDerivedAppearanceVars()
  if (!cached) return fromPrefs
  return { ...fromPrefs, ...cached }
}

export function clearAppearanceInlineTokens(
  root: HTMLElement,
  prefs: WebAppearancePreferencesV1,
) {
  const vars = appearanceCssVarsForCleanup(prefs)
  clearAppliedCssVars(root, vars)
  clearAllAppliedAppearanceVars(root)
}

/** @deprecated Use `clearAppearanceInlineTokens` */
export function clearCustomAppearanceInlineTokens(
  root: HTMLElement,
  prefs: WebAppearancePreferencesV1,
) {
  clearAppearanceInlineTokens(root, prefs)
}