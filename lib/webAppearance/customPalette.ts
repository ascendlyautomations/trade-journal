import type { WebAppearancePreset } from "./types.ts"

/** User-editable tokens (web custom appearance). */
export const CUSTOM_APPEARANCE_PALETTE_KEYS = [
  "page",
  "surface",
  "accent",
  "text",
  "textSecondary",
  "border",
  "positive",
  "negative",
] as const

export type CustomAppearancePaletteKey = (typeof CUSTOM_APPEARANCE_PALETTE_KEYS)[number]

export type CustomAppearancePalette = Record<CustomAppearancePaletteKey, string>

export const CUSTOM_PALETTE_LABELS: Record<CustomAppearancePaletteKey, string> = {
  page: "Page background",
  surface: "Card / surface",
  accent: "Accent",
  text: "Primary text",
  textSecondary: "Secondary text",
  border: "Borders",
  positive: "Profit",
  negative: "Loss",
}

export const PRESET_CUSTOM_PALETTES: Record<WebAppearancePreset, CustomAppearancePalette> = {
  dark: {
    page: "#0a0e13",
    surface: "#151b22",
    accent: "#4ec4e0",
    text: "#eef1f4",
    textSecondary: "#b4bfcc",
    border: "#2a3441",
    positive: "#3ddc97",
    negative: "#ff7b72",
  },
  light: {
    page: "#f4f6f8",
    surface: "#ffffff",
    accent: "#0891b2",
    text: "#0f172a",
    textSecondary: "#1e293b",
    border: "#d8dee6",
    positive: "#15803d",
    negative: "#dc2626",
  },
  og: {
    page: "#0b1628",
    surface: "#0f2744",
    accent: "#3b82f6",
    text: "#edf2f7",
    textSecondary: "#bccde0",
    border: "#314868",
    positive: "#4ade80",
    negative: "#f87171",
  },
}

export function defaultCustomPalette(basePreset: WebAppearancePreset): CustomAppearancePalette {
  return { ...PRESET_CUSTOM_PALETTES[basePreset] }
}