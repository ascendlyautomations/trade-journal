import type { CustomAppearancePalette } from "./customPalette.ts"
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
 * Categorical + secondary chart tokens for Custom — derived from the eight palette colors only.
 */
export function chartExtensionsFromPalette(
  palette: CustomAppearancePalette,
  light: boolean,
  textMuted: string,
): Record<string, string> {
  const { page, accent, positive, negative } = palette
  const catLong = positive
  const catShort = accent
  const catNeutral = textMuted
  const sessionNyAm = positive
  const sessionNyLunch = mixHex(positive, accent, 0.42)
  const sessionNyPm = light ? darken(positive, 0.06) : lighten(positive, 0.04)
  const sessionLondon = accent
  const sessionAsia = mixHex(accent, negative, 0.38)
  const sessionAfter = mixHex(textMuted, page, light ? 0.25 : 0.35)
  let chartSecondary = mixHex(accent, positive, 0.48)
  if (chartSecondary === accent || chartSecondary === positive) {
    chartSecondary = mixHex(accent, negative, 0.32)
  }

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