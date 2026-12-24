import type { WebAppearancePreset } from "./types.ts"
import { mixRgb, parseHexColor, rgbToHex } from "./colorMath.ts"

/** User-editable tokens (web custom appearance). */
export const CUSTOM_APPEARANCE_PALETTE_KEYS = [
  "page",
  "surface",
  "accent",
  "accentSecondary",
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
  accent: "Primary accent",
  accentSecondary: "Secondary accent",
  text: "Primary text",
  textSecondary: "Secondary text",
  border: "Borders",
  positive: "Profit",
  negative: "Loss",
}

function mixHex(a: string, b: string, weightB: number): string {
  const ra = parseHexColor(a)
  const rb = parseHexColor(b)
  if (!ra || !rb) return a
  return rgbToHex(mixRgb(ra, rb, weightB))
}

/** Default secondary accent for legacy eight-color palettes and partial imports. */
export function deriveLegacySecondaryAccent(
  palette: Pick<CustomAppearancePalette, "accent" | "positive" | "negative">,
): string {
  let secondary = mixHex(palette.accent, palette.positive, 0.48)
  if (secondary === palette.accent || secondary === palette.positive) {
    secondary = mixHex(palette.accent, palette.negative, 0.32)
  }
  return secondary
}

export function withResolvedSecondaryAccent(palette: CustomAppearancePalette): CustomAppearancePalette {
  const accentSecondary =
    palette.accentSecondary?.length >= 7
      ? palette.accentSecondary
      : deriveLegacySecondaryAccent(palette)
  return { ...palette, accentSecondary }
}

export const PRESET_CUSTOM_PALETTES: Record<WebAppearancePreset, CustomAppearancePalette> = {
  dark: {
    page: "#0a0e13",
    surface: "#151b22",
    accent: "#4ec4e0",
    accentSecondary: "#a78bfa",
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
    accentSecondary: "#6366f1",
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
    accentSecondary: "#38bdf8",
    text: "#edf2f7",
    textSecondary: "#bccde0",
    border: "#314868",
    positive: "#4ade80",
    negative: "#f87171",
  },
  rosewood: {
    page: "#21171d",
    surface: "#35252e",
    accent: "#e6a0b4",
    accentSecondary: "#d9b78c",
    text: "#f5e8ed",
    textSecondary: "#bca5af",
    border: "#59404d",
    positive: "#65d6a3",
    negative: "#ff8089",
  },
  evergreen: {
    page: "#20241e",
    surface: "#30362d",
    accent: "#b5c98b",
    accentSecondary: "#d6b47c",
    text: "#eef0e8",
    textSecondary: "#b0b9a4",
    border: "#485140",
    positive: "#75ce99",
    negative: "#ef8585",
  },
  mocha: {
    page: "#211c19",
    surface: "#342b25",
    accent: "#dca477",
    accentSecondary: "#e3cba8",
    text: "#f5ebe0",
    textSecondary: "#c3afa0",
    border: "#514239",
    positive: "#79cba0",
    negative: "#ef8980",
  },
  sandstone: {
    page: "#f3ebe3",
    surface: "#faf6f1",
    accent: "#b45309",
    accentSecondary: "#0d9488",
    text: "#292524",
    textSecondary: "#57534e",
    border: "#d6ccc2",
    positive: "#15803d",
    negative: "#b91c1c",
  },
}

export function defaultCustomPalette(basePreset: WebAppearancePreset): CustomAppearancePalette {
  return { ...PRESET_CUSTOM_PALETTES[basePreset] }
}