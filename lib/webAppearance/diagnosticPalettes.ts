import type { CustomAppearancePalette } from "./customPalette.ts"

/**
 * Diagnostic custom palettes for visual regression of semantic roles.
 * V1: original (primary text and loss both red — hard to distinguish).
 * V2: distinct primary vs loss; readable base pairings before contrast correction.
 */
export const DIAGNOSTIC_PALETTE_V1: CustomAppearancePalette = {
  page: "#b6cce2",
  surface: "#e5d1d1",
  accent: "#000000",
  accentSecondary: "#4b5563",
  text: "#ff0000",
  textSecondary: "#006aff",
  border: "#006eff",
  positive: "#058f38",
  negative: "#ff0000",
}

export const DIAGNOSTIC_PALETTE_V2: CustomAppearancePalette = {
  page: "#c5d4e8",
  surface: "#ebe3d6",
  accent: "#6d28d9",
  accentSecondary: "#0891b2",
  text: "#1e3a8a",
  textSecondary: "#14532d",
  border: "#475569",
  positive: "#058f38",
  negative: "#c2410c",
}

export const DIAGNOSTIC_PALETTE_IDS = ["diagnostic-v1", "diagnostic-v2"] as const
export type DiagnosticPaletteId = (typeof DIAGNOSTIC_PALETTE_IDS)[number]

export function diagnosticPaletteById(id: DiagnosticPaletteId): CustomAppearancePalette {
  return id === "diagnostic-v2" ? { ...DIAGNOSTIC_PALETTE_V2 } : { ...DIAGNOSTIC_PALETTE_V1 }
}