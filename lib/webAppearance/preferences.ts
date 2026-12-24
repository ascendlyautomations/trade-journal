import {
  deriveAppearanceTokens,
  derivePresetAppearanceTokens,
} from "./deriveTokens.ts"
import { defaultCustomPalette } from "./customPalette.ts"
import type { WebAppearanceMode, WebAppearancePreset, WebAppearancePreferencesV1 } from "./types.ts"
import { parseWebAppearancePreferences } from "./validate.ts"

export const WEB_APPEARANCE_PREFS_STORAGE_KEY = "tt-web-appearance-prefs"
export const WEB_APPEARANCE_DERIVED_VARS_STORAGE_KEY = "tt-web-appearance-derived"

/** @deprecated alias */
export const WEB_APPEARANCE_CUSTOM_DERIVED_VARS_STORAGE_KEY =
  WEB_APPEARANCE_DERIVED_VARS_STORAGE_KEY

export type WriteWebAppearancePreferencesLocalOptions = {
  /** Local apply from the signed-in user (cloud epoch bumps in cloudPersist). */
  userInitiated?: boolean
}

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

function deriveAndCacheAppearanceVars(prefs: WebAppearancePreferencesV1): Record<string, string> {
  const vars =
    prefs.mode === "custom"
      ? deriveAppearanceTokens(prefs.custom.tokens)
      : derivePresetAppearanceTokens(prefs.mode)
  if (typeof window !== "undefined") {
    window.localStorage.setItem(WEB_APPEARANCE_DERIVED_VARS_STORAGE_KEY, JSON.stringify(vars))
  }
  return vars
}

export function writeWebAppearancePreferencesLocal(
  prefs: WebAppearancePreferencesV1,
  options?: WriteWebAppearancePreferencesLocalOptions,
) {
  localWriteGeneration += 1
  const sanitized = parseWebAppearancePreferences(prefs)
  window.localStorage.setItem(WEB_APPEARANCE_PREFS_STORAGE_KEY, JSON.stringify(sanitized))
  window.localStorage.setItem("tt-web-appearance", sanitized.mode)
  deriveAndCacheAppearanceVars(sanitized)
}

function isValidDerivedVars(vars: Record<string, string> | null | undefined): vars is Record<string, string> {
  if (!vars || typeof vars !== "object") return false
  const page = vars["--tt-page"]
  const text = vars["--tt-text"]
  return typeof page === "string" && page.length > 0 && typeof text === "string" && text.length > 0
}

export function readDerivedAppearanceVars(): Record<string, string> | null {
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

/** @deprecated Use `readDerivedAppearanceVars` */
export function readDerivedCustomVars(): Record<string, string> | null {
  return readDerivedAppearanceVars()
}

export function appearanceVarsForPreferences(
  prefs: WebAppearancePreferencesV1,
): Record<string, string> {
  if (prefs.mode === "custom") {
    return deriveAppearanceTokens(prefs.custom.tokens)
  }
  return derivePresetAppearanceTokens(prefs.mode)
}

/** Rebuild derived CSS vars from prefs when cache is missing or invalid. */
export function ensureDerivedAppearanceVars(
  prefs?: WebAppearancePreferencesV1,
  options?: { persist?: boolean },
): Record<string, string> {
  const resolved = prefs ?? readWebAppearancePreferences()
  const fresh = appearanceVarsForPreferences(resolved)
  if (options?.persist !== false && typeof window !== "undefined" && window.localStorage) {
    window.localStorage.setItem(WEB_APPEARANCE_DERIVED_VARS_STORAGE_KEY, JSON.stringify(fresh))
  }
  return fresh
}

/** @deprecated Use `ensureDerivedAppearanceVars` */
export function ensureDerivedCustomVars(
  prefs?: WebAppearancePreferencesV1,
  options?: { persist?: boolean },
): Record<string, string> | null {
  const resolved = prefs ?? readWebAppearancePreferences()
  if (resolved.mode !== "custom") return null
  return ensureDerivedAppearanceVars(resolved, options)
}

export function setAppearanceModePreservingCustom(
  prefs: WebAppearancePreferencesV1,
  mode: WebAppearanceMode,
): WebAppearancePreferencesV1 {
  return parseWebAppearancePreferences({ ...prefs, mode })
}

/** Copies eight starter colors from a built-in preset into the custom editor (no theme binding). */
export function loadCustomPaletteFromStarterPreset(
  prefs: WebAppearancePreferencesV1,
  starter: WebAppearancePreset,
): WebAppearancePreferencesV1 {
  return parseWebAppearancePreferences({
    ...prefs,
    custom: { ...prefs.custom, tokens: defaultCustomPalette(starter) },
    activeSavedPresetId: null,
  })
}

/** @deprecated Use `loadCustomPaletteFromStarterPreset` */
export function setCustomBasePreset(
  prefs: WebAppearancePreferencesV1,
  basePreset: WebAppearancePreset,
  resetTokens: boolean,
): WebAppearancePreferencesV1 {
  if (!resetTokens) {
    return parseWebAppearancePreferences({
      ...prefs,
      custom: { ...prefs.custom, basePreset },
    })
  }
  return loadCustomPaletteFromStarterPreset(prefs, basePreset)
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