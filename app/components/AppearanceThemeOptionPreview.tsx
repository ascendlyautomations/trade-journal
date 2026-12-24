"use client"

import type { WebAppearance } from "@/lib/webAppearance"
import {
  PRESET_CUSTOM_PALETTES,
  type CustomAppearancePalette,
} from "@/lib/webAppearance/customPalette.ts"
import type { WebAppearancePreset } from "@/lib/webAppearance/types.ts"

const SWATCH_KEYS = [
  "page",
  "surface",
  "accent",
  "accentSecondary",
  "positive",
  "negative",
] as const satisfies readonly (keyof CustomAppearancePalette)[]

type Props = {
  theme: WebAppearance
  customTokens?: CustomAppearancePalette | null
}

function paletteForTheme(theme: WebAppearance, customTokens?: CustomAppearancePalette | null) {
  if (theme === "custom") {
    return customTokens ?? PRESET_CUSTOM_PALETTES.dark
  }
  return PRESET_CUSTOM_PALETTES[theme as WebAppearancePreset]
}

export default function AppearanceThemeOptionPreview({ theme, customTokens }: Props) {
  const palette = paletteForTheme(theme, customTokens)

  return (
    <div className="tt-appearance-gallery-card__visual" aria-hidden>
      <div
        className="tt-appearance-gallery-card__canvas"
        style={{ backgroundColor: palette.page, color: palette.text }}
      >
        <div
          className="tt-appearance-gallery-card__surface"
          style={{
            backgroundColor: palette.surface,
            borderColor: palette.border,
          }}
        >
          <span
            className="tt-appearance-gallery-card__text-primary"
            style={{ backgroundColor: palette.text }}
          />
          <span
            className="tt-appearance-gallery-card__text-secondary"
            style={{ backgroundColor: palette.textSecondary }}
          />
          <span className="tt-appearance-gallery-card__accents">
            <span
              className="tt-appearance-gallery-card__accent"
              style={{ backgroundColor: palette.accent }}
            />
            <span
              className="tt-appearance-gallery-card__accent tt-appearance-gallery-card__accent--secondary"
              style={{ backgroundColor: palette.accentSecondary }}
            />
          </span>
          <span className="tt-appearance-gallery-card__chart">
            {[52, 68, 44, 72, 56, 64].map((h, i) => (
              <span
                key={i}
                className="tt-appearance-gallery-card__chart-bar"
                style={{
                  height: `${h}%`,
                  backgroundColor: i % 2 === 0 ? palette.accent : palette.accentSecondary,
                }}
              />
            ))}
          </span>
        </div>
      </div>
      <div className="tt-appearance-gallery-card__swatches">
        {SWATCH_KEYS.map((key) => (
          <span
            key={key}
            className="tt-appearance-gallery-card__swatch"
            style={{ backgroundColor: palette[key] }}
            title={key}
          />
        ))}
      </div>
    </div>
  )
}