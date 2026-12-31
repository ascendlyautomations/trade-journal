import type { CustomAppearancePalette } from "./customPalette.ts"
import { withResolvedSecondaryAccent } from "./customPalette.ts"
import {
  darken,
  lighten,
  mixRgb,
  parseHexColor,
  rgbToHex,
  rgbaFromRgb,
} from "./colorMath.ts"

function mixHex(a: string, b: string, weightB: number): string {
  const ra = parseHexColor(a)
  const rb = parseHexColor(b)
  if (!ra || !rb) return a
  return rgbToHex(mixRgb(ra, rb, weightB))
}

function softFill(hex: string, light: boolean): string {
  const rgb = parseHexColor(hex)
  if (!rgb) return hex
  return rgbaFromRgb(rgb, light ? 0.12 : 0.16)
}

function catLabel(hex: string, light: boolean): string {
  return light ? darken(hex, 0.14) : lighten(hex, 0.2)
}

/**
 * Categorical + secondary chart tokens from palette accents, P/L, and neutrals.
 */
export function chartExtensionsFromPalette(
  palette: CustomAppearancePalette,
  light: boolean,
  textMuted: string,
): Record<string, string> {
  const resolved = withResolvedSecondaryAccent(palette)
  const { accent, accentSecondary } = resolved
  const catLong = resolved.positive
  const catShort = accent
  const catNeutral = textMuted
  // Session fills are categorical (trade distribution), not P/L semantics.
  const sessionNyAm = mixHex(accent, accentSecondary, light ? 0.12 : 0.18)
  const sessionNyLunch = mixHex(accent, accentSecondary, 0.46)
  const sessionNyPm = mixHex(accentSecondary, accent, light ? 0.34 : 0.28)
  const sessionLondon = mixHex(accent, textMuted, light ? 0.2 : 0.26)
  const sessionAsia = accentSecondary
  const sessionAfter = mixHex(accentSecondary, textMuted, light ? 0.36 : 0.44)
  const chartSecondary = accentSecondary

  return {
    "--tt-cat-long": catLong,
    "--tt-cat-long-label": catLabel(catLong, light),
    "--tt-cat-long-soft": softFill(catLong, light),
    "--tt-cat-short": catShort,
    "--tt-cat-short-label": catLabel(catShort, light),
    "--tt-cat-short-soft": softFill(catShort, light),
    "--tt-cat-neutral": catNeutral,
    "--tt-cat-neutral-label": light ? darken(catNeutral, 0.1) : lighten(catNeutral, 0.15),
    "--tt-cat-session-ny-am": sessionNyAm,
    "--tt-cat-session-ny-am-label": catLabel(sessionNyAm, light),
    "--tt-cat-session-ny-lunch": sessionNyLunch,
    "--tt-cat-session-ny-lunch-label": catLabel(sessionNyLunch, light),
    "--tt-cat-session-ny-pm": sessionNyPm,
    "--tt-cat-session-ny-pm-label": catLabel(sessionNyPm, light),
    "--tt-cat-session-london": sessionLondon,
    "--tt-cat-session-london-label": catLabel(sessionLondon, light),
    "--tt-cat-session-asia": sessionAsia,
    "--tt-cat-session-asia-label": catLabel(sessionAsia, light),
    "--tt-cat-session-after": sessionAfter,
    "--tt-cat-session-after-label": catLabel(sessionAfter, light),
    "--tt-chart-series-secondary": chartSecondary,
    "--tt-chart-heatmap-mix-floor": light ? "0.34" : "0.28",
  }
}