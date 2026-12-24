import { derivePresetAppearanceTokens } from "./deriveTokens.ts"

/** Precomputed for blocking boot (`webAppearanceBootScript`) before the app bundle runs. */
export const PRESET_DERIVED_APPEARANCE_VARS = {
  dark: derivePresetAppearanceTokens("dark"),
  light: derivePresetAppearanceTokens("light"),
  og: derivePresetAppearanceTokens("og"),
  rosewood: derivePresetAppearanceTokens("rosewood"),
  evergreen: derivePresetAppearanceTokens("evergreen"),
  mocha: derivePresetAppearanceTokens("mocha"),
  sandstone: derivePresetAppearanceTokens("sandstone"),
  /** Legacy `localStorage` / cloud mode ids (same derived tokens as mapped presets). */
  midnight: derivePresetAppearanceTokens("midnight"),
  slate: derivePresetAppearanceTokens("slate"),
  forest: derivePresetAppearanceTokens("forest"),
  graphite: derivePresetAppearanceTokens("graphite"),
} as const