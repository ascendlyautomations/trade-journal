"use client"

import type { WebAppearance } from "@/lib/webAppearance"
import type { CustomAppearancePalette } from "@/lib/webAppearance/customPalette.ts"

type PreviewColors = {
  page: string
  surface: string
  accent: string
  text: string
  positive: string
}

const PRESET_PREVIEW: Record<Exclude<WebAppearance, "custom">, PreviewColors> = {
  dark: {
    page: "#0a0e13",
    surface: "#151b22",
    accent: "#4ec4e0",
    text: "#eef1f4",
    positive: "#3ddc97",
  },
  light: {
    page: "#f4f6f8",
    surface: "#ffffff",
    accent: "#0369a1",
    text: "#0f172a",
    positive: "#047857",
  },
  og: {
    page: "#0b1220",
    surface: "#142033",
    accent: "#3b82f6",
    text: "#e8eef8",
    positive: "#4ade80",
  },
}

type Props = {
  theme: WebAppearance
  customTokens?: CustomAppearancePalette | null
}

export default function AppearanceThemeOptionPreview({ theme, customTokens }: Props) {
  const colors: PreviewColors =
    theme === "custom" && customTokens
      ? {
          page: customTokens.page,
          surface: customTokens.surface,
          accent: customTokens.accent,
          text: customTokens.text,
          positive: customTokens.positive,
        }
      : theme === "custom"
        ? {
            page: "#1a1524",
            surface: "#2a2340",
            accent: "#a78bfa",
            text: "#f5f3ff",
            positive: "#34d399",
          }
        : PRESET_PREVIEW[theme]

  return (
    <div className="tt-settings-v2-appearance-theme-preview" aria-hidden>
      <div
        className="tt-settings-v2-appearance-theme-preview__frame"
        style={{ backgroundColor: colors.page, color: colors.text }}
      >
        <div
          className="tt-settings-v2-appearance-theme-preview__topbar"
          style={{ backgroundColor: colors.surface }}
        />
        <div className="tt-settings-v2-appearance-theme-preview__body">
          <div
            className="tt-settings-v2-appearance-theme-preview__card"
            style={{ backgroundColor: colors.surface, borderColor: colors.accent }}
          >
            <span
              className="tt-settings-v2-appearance-theme-preview__line"
              style={{ backgroundColor: colors.text, opacity: 0.85 }}
            />
            <span
              className="tt-settings-v2-appearance-theme-preview__line tt-settings-v2-appearance-theme-preview__line--short"
              style={{ backgroundColor: colors.text, opacity: 0.45 }}
            />
            <span
              className="tt-settings-v2-appearance-theme-preview__pill"
              style={{ backgroundColor: colors.accent }}
            />
          </div>
          <span
            className="tt-settings-v2-appearance-theme-preview__stat"
            style={{ color: colors.positive }}
          >
            +0.0%
          </span>
        </div>
      </div>
    </div>
  )
}