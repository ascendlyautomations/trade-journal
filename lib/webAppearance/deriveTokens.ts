import {
  contrastRatio,
  darken,
  isLightAppearance,
  lighten,
  mixRgb,
  parseHexColor,
  pickOnColor,
  rgbaFromRgb,
  rgbToHex,
} from "./colorMath.ts"
import type { CustomAppearancePalette } from "./customPalette.ts"
import { PRESET_CUSTOM_PALETTES } from "./customPalette.ts"
import { chartExtensionsFromPalette } from "./deriveChartExtensionsFromPalette.ts"
import type { WebAppearancePreset } from "./types.ts"

export type DerivedAppearanceCssVars = Record<string, string>

function ensureReadableText(textHex: string, bgHex: string): string {
  const text = parseHexColor(textHex)
  const bg = parseHexColor(bgHex)
  if (!text || !bg) return textHex
  if (contrastRatio(text, bg) >= 4.5) return textHex
  return isLightAppearance(bgHex) ? darken(textHex, 0.25) : lighten(textHex, 0.2)
}

function mixHex(a: string, b: string, weightB: number): string {
  const ra = parseHexColor(a)
  const rb = parseHexColor(b)
  if (!ra || !rb) return a
  return rgbToHex(mixRgb(ra, rb, weightB))
}

/**
 * Universal appearance engine — eight palette inputs, shared derivation for presets and Custom.
 * Luminance branch from `page`, not preset name.
 */
export function deriveAppearanceTokens(
  palette: CustomAppearancePalette,
): DerivedAppearanceCssVars {
  const light = isLightAppearance(palette.page)
  const page = palette.page
  const surface = palette.surface
  const text = ensureReadableText(palette.text, page)
  const textSecondary = ensureReadableText(palette.textSecondary, surface)
  const textTertiary = mixHex(textSecondary, page, light ? 0.35 : 0.25)
  const textMuted = mixHex(textSecondary, page, light ? 0.55 : 0.4)
  const textDisabled = mixHex(textMuted, page, 0.45)
  const textLabel = light ? textTertiary : textSecondary
  const textPlaceholder = textMuted
  const surfaceNested = mixHex(surface, page, light ? 0.55 : 0.65)
  const surfaceRaised = light ? surface : lighten(surface, 0.06)
  const surfaceHover = light ? darken(surface, 0.04) : lighten(surface, 0.1)
  const borderSubtle = mixHex(palette.border, page, light ? 0.55 : 0.35)
  const borderStrong = light ? darken(palette.border, 0.12) : lighten(palette.border, 0.12)
  const accentHover = light ? darken(palette.accent, 0.08) : lighten(palette.accent, 0.12)
  const accentPressed = light ? darken(palette.accent, 0.16) : darken(palette.accent, 0.08)
  const textAccent = light ? darken(palette.accent, 0.06) : lighten(palette.accent, 0.06)
  const accentRgb = parseHexColor(palette.accent)
  const onAccent = accentRgb ? pickOnColor(accentRgb) : "#041018"
  const selectedAlpha = light ? 0.1 : 0.12
  const positiveRgb = parseHexColor(palette.positive)
  const negativeRgb = parseHexColor(palette.negative)
  const positiveSoft = positiveRgb
    ? rgbaFromRgb(positiveRgb, light ? 0.1 : 0.14)
    : palette.positive
  const negativeSoft = negativeRgb
    ? rgbaFromRgb(negativeRgb, light ? 0.08 : 0.14)
    : palette.negative
  const warning = light ? "#b45309" : "#e3b341"
  const warningRgb = parseHexColor(warning)!
  const info = light ? "#0284c7" : lighten(palette.accent, 0.15)
  const infoRgb = parseHexColor(info)!
  const ring = accentRgb ? rgbaFromRgb(accentRgb, light ? 0.32 : 0.35) : palette.accent
  const overlay = light ? "rgb(15 23 42 / 0.35)" : "rgb(0 0 0 / 0.62)"
  const sidebar = mixHex(page, surface, light ? 0.15 : 0.35)
  const pageRgb = parseHexColor(page)!
  const topbar = rgbaFromRgb(pageRgb, light ? 0.94 : 0.92)
  const shadowCard = light
    ? "0 1px 2px rgb(15 23 42 / 0.06), 0 2px 8px rgb(15 23 42 / 0.04)"
    : "0 1px 2px rgb(0 0 0 / 0.35), 0 4px 12px rgb(0 0 0 / 0.25)"
  const shadowElevated = light
    ? "0 8px 24px rgb(15 23 42 / 0.1)"
    : "0 12px 32px rgb(0 0 0 / 0.45)"
  const chartGrid = light ? borderSubtle : palette.border
  const chartTooltipBg = surfaceRaised
  const surfaceBlur = light ? "0px" : "10px"
  const extensions = chartExtensionsFromPalette(palette, light, textMuted)

  const core: DerivedAppearanceCssVars = {
    "--tt-page": page,
    "--tt-sidebar-bg": sidebar,
    "--tt-topbar-bg": topbar,
    "--tt-surface": surface,
    "--tt-surface-nested": surfaceNested,
    "--tt-surface-raised": surfaceRaised,
    "--tt-surface-hover": surfaceHover,
    "--tt-surface-overlay": overlay,
    "--tt-border": palette.border,
    "--tt-border-subtle": borderSubtle,
    "--tt-border-strong": borderStrong,
    "--tt-text": text,
    "--tt-text-secondary": textSecondary,
    "--tt-text-tertiary": textTertiary,
    "--tt-text-muted": textMuted,
    "--tt-text-disabled": textDisabled,
    "--tt-text-inverse": light ? "#ffffff" : page,
    "--tt-text-accent": textAccent,
    "--tt-text-link": accentHover,
    "--tt-text-label": textLabel,
    "--tt-text-placeholder": textPlaceholder,
    "--tt-accent": palette.accent,
    "--tt-accent-fill": "var(--tt-accent)",
    "--tt-accent-hover": accentHover,
    "--tt-accent-pressed": accentPressed,
    "--tt-on-accent": onAccent,
    "--tt-selected": accentRgb ? rgbaFromRgb(accentRgb, selectedAlpha) : palette.accent,
    "--tt-positive": palette.positive,
    "--tt-negative": palette.negative,
    "--tt-neutral-financial": textMuted,
    "--tt-success": palette.positive,
    "--tt-warning": warning,
    "--tt-error": palette.negative,
    "--tt-info": info,
    "--tt-positive-soft": positiveSoft,
    "--tt-negative-soft": negativeSoft,
    "--tt-warning-soft": rgbaFromRgb(warningRgb, light ? 0.1 : 0.14),
    "--tt-info-soft": rgbaFromRgb(infoRgb, light ? 0.1 : 0.12),
    "--tt-ring": ring,
    "--tt-shadow-card": shadowCard,
    "--tt-shadow-elevated": shadowElevated,
    "--tt-chart-grid": chartGrid,
    "--tt-chart-axis": textMuted,
    "--tt-chart-series": palette.accent,
    "--tt-chart-positive": palette.positive,
    "--tt-chart-negative": palette.negative,
    "--tt-chart-tooltip-bg": chartTooltipBg,
    "--tt-chart-tooltip-text": text,
    "--tt-chart-tooltip-border": palette.border,
    "--tt-chart-reference": textDisabled,
    "--tt-chart-tick": textMuted,
    "--tt-cat-balanced-label": textSecondary,
    "--tt-leaderboard-you-line": text,
    "--tt-navbar": sidebar,
    "--tt-tooltip-bg": chartTooltipBg,
    "--tt-tooltip-text": text,
    ...extensions,
  }

  return bridgeTailwindSemantics(core, surfaceBlur, light)
}

export function derivePresetAppearanceTokens(
  preset: Exclude<WebAppearancePreset, never>,
): DerivedAppearanceCssVars {
  return deriveAppearanceTokens(PRESET_CUSTOM_PALETTES[preset])
}

export function deriveCustomAppearanceCssVars(
  palette: CustomAppearancePalette,
  /** @deprecated Ignored — extensions follow page luminance. Kept for call-site compatibility. */
  _legacyBasePreset?: WebAppearancePreset,
): DerivedAppearanceCssVars {
  return deriveAppearanceTokens(palette)
}

function bridgeTailwindSemantics(
  tt: DerivedAppearanceCssVars,
  surfaceBlur: string,
  light: boolean,
): DerivedAppearanceCssVars {
  return {
    ...tt,
    "--background": tt["--tt-page"],
    "--foreground": tt["--tt-text"],
    "--surface-primary": tt["--tt-page"],
    "--surface-secondary": tt["--tt-surface-nested"],
    "--surface-elevated": tt["--tt-surface-raised"],
    "--surface-overlay": tt["--tt-surface-overlay"],
    "--card": tt["--tt-surface"],
    "--card-foreground": tt["--tt-text"],
    "--card-border": tt["--tt-border"],
    "--foreground-secondary": tt["--tt-text-secondary"],
    "--muted": tt["--tt-text-muted"],
    "--muted-foreground": tt["--tt-text-muted"],
    "--label": tt["--tt-text-tertiary"],
    "--border": tt["--tt-border"],
    "--border-subtle": tt["--tt-border-subtle"],
    "--divider": tt["--tt-border-subtle"],
    "--input": light ? "#ffffff" : tt["--tt-surface-raised"],
    "--input-border": tt["--tt-border"],
    "--input-foreground": tt["--tt-text"],
    "--placeholder": tt["--tt-text-muted"],
    "--accent": tt["--tt-accent"],
    "--accent-hover": tt["--tt-accent-hover"],
    "--accent-soft": tt["--tt-selected"],
    "--accent-foreground": tt["--tt-on-accent"],
    "--positive": tt["--tt-positive"],
    "--positive-soft": tt["--tt-positive-soft"],
    "--negative": tt["--tt-negative"],
    "--negative-soft": tt["--tt-negative-soft"],
    "--warning": tt["--tt-warning"],
    "--warning-soft": tt["--tt-warning-soft"],
    "--info": tt["--tt-info"],
    "--info-soft": tt["--tt-info-soft"],
    "--destructive": tt["--tt-error"],
    "--destructive-foreground": light ? "#ffffff" : tt["--tt-text"],
    "--ring": tt["--tt-ring"],
    "--focus-ring": tt["--tt-ring"],
    "--chrome": tt["--tt-sidebar-bg"],
    "--chrome-foreground": tt["--tt-text"],
    "--chrome-border": tt["--tt-border"],
    "--overlay": tt["--tt-surface-overlay"],
    "--nav-link-hover": tt["--tt-text-link"],
    "--chart-grid": tt["--tt-chart-grid"],
    "--chart-axis": tt["--tt-chart-axis"],
    "--chart-axis-label": tt["--tt-text-muted"],
    "--chart-tooltip-bg": tt["--tt-chart-tooltip-bg"],
    "--chart-tooltip-border": tt["--tt-chart-tooltip-border"],
    "--chart-tooltip-label": tt["--tt-text-muted"],
    "--chart-tooltip-value": tt["--tt-text"],
    "--chart-equity": tt["--tt-chart-positive"],
    "--chart-secondary": tt["--tt-chart-series-secondary"] ?? tt["--tt-chart-series"],
    "--chart-positive": tt["--tt-chart-positive"],
    "--chart-negative": tt["--tt-chart-negative"],
    "--shadow-card": tt["--tt-shadow-card"],
    "--shadow-elevated": tt["--tt-shadow-elevated"],
    "--surface-blur": surfaceBlur,
    colorScheme: light ? "light" : "dark",
  }
}

let derivedVarKeysCache: string[] | null = null

/** Keys `applyCssVarsToElement` may set — used to clear inline appearance on switch. */
export function allDerivedAppearanceVarKeys(): string[] {
  if (derivedVarKeysCache) return derivedVarKeysCache
  const sample = derivePresetAppearanceTokens("dark")
  derivedVarKeysCache = Object.keys(sample)
  return derivedVarKeysCache
}

export function cssVarsToInlineStyle(vars: DerivedAppearanceCssVars): Record<string, string> {
  const style: Record<string, string> = {}
  for (const [key, value] of Object.entries(vars)) {
    if (key === "colorScheme") style.colorScheme = value
    else style[key] = value
  }
  return style
}

export function applyCssVarsToElement(el: HTMLElement, vars: DerivedAppearanceCssVars) {
  for (const [key, value] of Object.entries(vars)) {
    if (key === "colorScheme") {
      el.style.colorScheme = value === "light" ? "light" : "dark"
    } else {
      el.style.setProperty(key, value)
    }
  }
}

export function clearAppliedCssVars(el: HTMLElement, vars: DerivedAppearanceCssVars) {
  for (const key of Object.keys(vars)) {
    if (key === "colorScheme") el.style.removeProperty("color-scheme")
    else el.style.removeProperty(key)
  }
}

export function clearAllAppliedAppearanceVars(el: HTMLElement) {
  const keys = allDerivedAppearanceVarKeys()
  for (const key of keys) {
    if (key === "colorScheme") el.style.removeProperty("color-scheme")
    else el.style.removeProperty(key)
  }
}