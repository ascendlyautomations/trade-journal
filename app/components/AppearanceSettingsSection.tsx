"use client"

import { useLayoutEffect, useMemo, useState } from "react"
import { Check } from "lucide-react"
import AppearanceLivePreview from "@/app/components/AppearanceLivePreview"
import AppearanceThemeOptionPreview from "@/app/components/AppearanceThemeOptionPreview"
import CustomAppearanceEditor from "@/app/components/CustomAppearanceEditor"
import {
  SETTINGS_V2_APPEARANCE_THEME_CARD,
  SETTINGS_V2_APPEARANCE_THEME_GRID,
  SETTINGS_V2_PROFILE_PANEL_SECTION,
} from "@/app/components/settings/settingsV2Chrome"
import {
  WEB_APPEARANCE_CHANGE_EVENT,
  type WebAppearance,
  readWebAppearance,
  readWebAppearancePreferences,
  writeWebAppearance,
} from "@/lib/webAppearance"
import { deriveCustomAppearanceCssVars } from "@/lib/webAppearance/deriveTokens.ts"
import type { WebAppearancePreferencesV1 } from "@/lib/webAppearance/types.ts"
import { consumeOpenCustomAppearanceEditorRequest } from "@/lib/webAppearance/openCustomEditor.ts"
import { serverSafeAppearanceUiState } from "@/lib/webAppearance/appearanceHydration.ts"

const OPTIONS: {
  id: WebAppearance
  label: string
  badge?: string
}[] = [
  { id: "dark", label: "Dark", badge: "Default" },
  { id: "light", label: "Light" },
  { id: "og", label: "TradeTraxs OG" },
  { id: "custom", label: "Custom" },
]

export default function AppearanceSettingsSection() {
  const serverSafe = serverSafeAppearanceUiState()
  const [appearanceHydrated, setAppearanceHydrated] = useState(false)
  const [active, setActive] = useState<WebAppearance>(serverSafe.active)
  const [editingCustom, setEditingCustom] = useState(false)
  const [customDraft, setCustomDraft] = useState<WebAppearancePreferencesV1>(
    serverSafe.customDraft,
  )

  useLayoutEffect(() => {
    const mode = readWebAppearance()
    setActive(mode)
    setCustomDraft(readWebAppearancePreferences())
    setAppearanceHydrated(true)
    if (consumeOpenCustomAppearanceEditorRequest()) {
      setEditingCustom(true)
    } else {
      setEditingCustom(mode === "custom")
    }

    const sync = () => {
      setActive(readWebAppearance())
      setCustomDraft(readWebAppearancePreferences())
    }
    window.addEventListener(WEB_APPEARANCE_CHANGE_EVENT, sync)
    window.addEventListener("storage", sync)
    return () => {
      window.removeEventListener(WEB_APPEARANCE_CHANGE_EVENT, sync)
      window.removeEventListener("storage", sync)
    }
  }, [])

  const draftPreviewVars = useMemo(() => {
    if (!editingCustom) return null
    return deriveCustomAppearanceCssVars(
      customDraft.custom.tokens,
      customDraft.custom.basePreset,
    )
  }, [editingCustom, customDraft.custom.tokens, customDraft.custom.basePreset])

  const openCustomEditor = () => {
    setCustomDraft(readWebAppearancePreferences())
    setEditingCustom(true)
  }

  return (
    <div
      className="w-full min-w-0"
      data-appearance-settings-ready={appearanceHydrated ? "true" : undefined}
    >
      <div
        className={SETTINGS_V2_APPEARANCE_THEME_GRID}
        role="radiogroup"
        aria-label="Theme"
      >
        {OPTIONS.map((option) => {
          const selected =
            active === option.id || (option.id === "custom" && editingCustom)
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              data-testid={`settings.appearance.theme.${option.id}`}
              onClick={() => {
                if (option.id === "custom") {
                  openCustomEditor()
                  return
                }
                setEditingCustom(false)
                writeWebAppearance(option.id)
                setActive(option.id)
              }}
              className={`${SETTINGS_V2_APPEARANCE_THEME_CARD}${
                selected ? " tt-settings-v2-appearance-theme-card--selected" : ""
              }`}
            >
              <AppearanceThemeOptionPreview
                theme={option.id}
                customTokens={
                  appearanceHydrated && option.id === "custom"
                    ? customDraft.custom.tokens
                    : undefined
                }
              />
              <span className="tt-settings-v2-appearance-theme-card__label">
                <span className="tt-settings-v2-appearance-theme-card__title">
                  {option.label}
                </span>
                {option.badge ? (
                  <span className="tt-settings-v2-appearance-theme-card__badge">
                    {option.badge}
                  </span>
                ) : null}
              </span>
              {selected ? (
                <span className="tt-settings-v2-appearance-theme-card__check" aria-hidden>
                  <Check strokeWidth={2.5} className="h-3.5 w-3.5" />
                </span>
              ) : null}
            </button>
          )
        })}
      </div>

      <div className={SETTINGS_V2_PROFILE_PANEL_SECTION}>
        {editingCustom ? (
          <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start">
            <CustomAppearanceEditor
              draft={customDraft}
              onDraftChange={setCustomDraft}
              onClose={() => {
                setActive(readWebAppearance())
                setEditingCustom(readWebAppearance() === "custom")
                setCustomDraft(readWebAppearancePreferences())
              }}
            />
            <AppearanceLivePreview
              overrideVars={draftPreviewVars}
              className="lg:sticky lg:top-4"
              compact
            />
          </div>
        ) : (
          <AppearanceLivePreview className="w-full" compact />
        )}
      </div>
    </div>
  )
}