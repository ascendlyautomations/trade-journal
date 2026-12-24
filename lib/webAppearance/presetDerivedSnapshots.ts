import { derivePresetAppearanceTokens } from "./deriveTokens.ts"

/** Precomputed for blocking boot (`webAppearanceBootScript`) before the app bundle runs. */
export const PRESET_DERIVED_APPEARANCE_VARS = {
  dark: derivePresetAppearanceTokens("dark"),
  light: derivePresetAppearanceTokens("light"),
  og: derivePresetAppearanceTokens("og"),
} as const