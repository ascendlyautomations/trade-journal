import { deriveCustomAppearanceCssVars } from "./deriveTokens.ts"
import { defaultCustomPalette } from "./customPalette.ts"
import type { WebAppearanceMode, WebAppearancePreset, WebAppearancePreferencesV1 } from "./types.ts"
import { parseWebAppearancePreferences } from "./validate.ts"

export const WEB_APPEARANCE_PREFS_STORAGE_KEY = "tt-web-appearance-prefs"
export const WEB_APPEARANCE_DERIVED_VARS_STORAGE_KEY = "tt-web-appearance-custom-derived"

/** Bumped on every local prefs write so async cloud sync cannot overwrite a newer selection. */
let localWriteGeneration = 0

export function getWebAppearanceLocalWriteGeneration(): number {
  return localWriteGeneration
}

export function readWebAppearancePreferences(): WebAppearancePreferencesV1 {
  if (typeof window === "undefined") return parseWebAppearancePreferences(null)
  try {
    const raw = window.localStorage.getItem(WEB_APPEARANCE_PREFS_STORAGE_KEY)
    if (!raw) return migrateLegacyAppearanceOnly()
    return parseWebAppearancePreferences(JSON.parse(raw))
  } catch {
    return migrateLegacyAppearanceOnly()
  }
}

function migrateLegacyAppearanceOnly(): WebAppearancePreferencesV1 {
  try {
    const legacy = window.localStorage.getItem("tt-web-appearance")
    const prefs = parseWebAppearancePreferences({
      version: 1,
      mode: legacy ?? "dark",
      custom: { basePreset: "dark", tokens: defaultCustomPalette("dark") },
    })
    writeWebAppearancePreferencesLocal(prefs)
    return prefs
  } catch {
    return parseWebAppearancePreferences(null)
  }
}

export function writeWebAppearancePreferencesLocal(prefs: WebAppearancePreferencesV1) {
  localWriteGeneration += 1
  const sanitized = parseWebAppearancePreferences(prefs)
  window.localStorage.setItem(WEB_APPEARANCE_PREFS_STORAGE_KEY, JSON.stringify(sanitized))
  window.localStorage.setItem("tt-web-appearance", sanitized.mode)
  if (sanitized.mode === "custom") {
    const vars = deriveCustomAppearanceCssVars(
      sanitized.custom.tokens,
      sanitized.custom.basePreset,
    )
    window.localStorage.setItem(WEB_APPEARANCE_DERIVED_VARS_STORAGE_KEY, JSON.stringify(vars))
  } else {
    window.localStorage.removeItem(WEB_APPEARANCE_DERIVED_VARS_STORAGE_KEY)
  }
}

function isValidDerivedVars(vars: Record<string, string> | null | undefined): vars is Record<string, string> {
  if (!vars || typeof vars !== "object") return false
  const page = vars["--tt-page"]
  const text = vars["--tt-text"]
  return typeof page === "string" && page.length > 0 && typeof text === "string" && text.length > 0
}

export function readDerivedCustomVars(): Record<string, string> | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(WEB_APPEARANCE_DERIVED_VARS_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Record<string, string>
    return isValidDerivedVars(parsed) ? parsed : null
  } catch {
    return null
  }
}

/** Rebuild custom derived CSS vars from prefs when cache is missing or invalid. */
export function ensureDerivedCustomVars(
  prefs?: WebAppearancePreferencesV1,
  options?: { persist?: boolean },
): Record<string, string> | null {
  const resolved = prefs ?? readWebAppearancePreferences()
  if (resolved.mode !== "custom") return null
  const cached = readDerivedCustomVars()
  if (cached) return cached
  const vars = deriveCustomAppearanceCssVars(
    resolved.custom.tokens,
    resolved.custom.basePreset,
  )
  if (options?.persist !== false && typeof window !== "undefined" && window.localStorage) {
    window.localStorage.setItem(WEB_APPEARANCE_DERIVED_VARS_STORAGE_KEY, JSON.stringify(vars))
  }
  return vars
}

export function setAppearanceModePreservingCustom(
  prefs: WebAppearancePreferencesV1,
  mode: WebAppearanceMode,
): WebAppearancePreferencesV1 {
  return parseWebAppearancePreferences({ ...prefs, mode })
}

export function setCustomBasePreset(
  prefs: WebAppearancePreferencesV1,
  basePreset: WebAppearancePreset,
  resetTokens: boolean,
): WebAppearancePreferencesV1 {
  const tokens = resetTokens
    ? defaultCustomPalette(basePreset)
    : prefs.custom.tokens
  return parseWebAppearancePreferences({
    ...prefs,
    custom: { basePreset, tokens },
    activeSavedPresetId: null,
  })
}

export function updateCustomTokens(
  prefs: WebAppearancePreferencesV1,
  tokens: WebAppearancePreferencesV1["custom"]["tokens"],
): WebAppearancePreferencesV1 {
  return parseWebAppearancePreferences({
    ...prefs,
    custom: { ...prefs.custom, tokens },
    activeSavedPresetId: null,
  })
}