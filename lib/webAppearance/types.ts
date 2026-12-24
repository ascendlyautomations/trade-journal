import type { CustomAppearancePalette } from "./customPalette.ts"

export const WEB_APPEARANCE_PRESETS = [
  "dark",
  "light",
  "og",
  "rosewood",
  "evergreen",
  "mocha",
  "sandstone",
] as const
export type WebAppearancePreset = (typeof WEB_APPEARANCE_PRESETS)[number]

export const WEB_APPEARANCE_MODES = [...WEB_APPEARANCE_PRESETS, "custom"] as const
export type WebAppearanceMode = (typeof WEB_APPEARANCE_MODES)[number]

export type WebAppearanceCustomState = {
  /** Legacy JSON field only — styling uses eight `tokens` + luminance, not this value. */
  basePreset: WebAppearancePreset
  tokens: CustomAppearancePalette
}

/** User-named snapshot of custom colors (max 3 per account). */
export type SavedCustomAppearancePreset = {
  id: string
  name: string
  /** Legacy JSON field only; new saves use `"dark"`. Tokens drive appearance. */
  basePreset: WebAppearancePreset
  tokens: CustomAppearancePalette
  updatedAt: string
}

export const MAX_SAVED_CUSTOM_PRESETS = 3

export type WebAppearancePreferencesV1 = {
  version: 1
  mode: WebAppearanceMode
  custom: WebAppearanceCustomState
  /** Named custom palettes; omitted in legacy rows until migrated in-app. */
  savedCustomPresets?: SavedCustomAppearancePreset[]
  /** Saved preset applied to the current custom theme, if any. */
  activeSavedPresetId?: string | null
}