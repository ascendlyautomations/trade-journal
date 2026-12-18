"use client"

import { useCallback, useRef, useState } from "react"
import CustomAppearanceSavedPresets from "@/app/components/CustomAppearanceSavedPresets"
import {
  readWebAppearancePreferences,
} from "@/lib/webAppearance"
import {
  CUSTOM_APPEARANCE_PALETTE_KEYS,
  CUSTOM_PALETTE_LABELS,
  type CustomAppearancePalette,
  type CustomAppearancePaletteKey,
} from "@/lib/webAppearance/customPalette.ts"
import { normalizeHexColor } from "@/lib/webAppearance/colorMath.ts"
import { persistWebAppearancePreferences } from "@/lib/webAppearance/persistClientPreferences.ts"
import {
  setCustomBasePreset,
  updateCustomTokens,
} from "@/lib/webAppearance/preferences.ts"
import type { WebAppearancePreferencesV1, WebAppearancePreset } from "@/lib/webAppearance/types.ts"
import {
  SETTINGS_V2_BTN_PRIMARY,
  SETTINGS_V2_BTN_SECONDARY,
  SETTINGS_V2_PROFILE_PANEL_SECTION,
  SETTINGS_V2_PROFILE_SECTION_HEADING,
} from "@/app/components/settings/settingsV2Chrome"
import {
  draftHasUnsavedColorEdits,
  listSavedCustomPresets,
  savedPresetMatchesCustom,
} from "@/lib/webAppearance/savedCustomPresets.ts"

const PRESET_OPTIONS: { id: WebAppearancePreset; label: string }[] = [
  { id: "dark", label: "Dark" },
  { id: "light", label: "Light" },
  { id: "og", label: "TradeTraxs OG" },
]

type Props = {
  draft: WebAppearancePreferencesV1
  onDraftChange: (next: WebAppearancePreferencesV1) => void
  onClose?: () => void
}

export default function CustomAppearanceEditor({ draft, onDraftChange, onClose }: Props) {
  const [persisted, setPersisted] = useState(() => readWebAppearancePreferences())
  const persistedRef = useRef(persisted)
  const [status, setStatus] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const syncPersistedRef = (next: WebAppearancePreferencesV1) => {
    persistedRef.current = next
    setPersisted(next)
  }

  const setToken = useCallback(
    (key: CustomAppearancePaletteKey, raw: string) => {
      const hex = normalizeHexColor(raw)
      if (!hex) return
      const color = hex.length === 9 ? hex.slice(0, 7) : hex
      onDraftChange(
        updateCustomTokens(draft, {
          ...draft.custom.tokens,
          [key]: color,
        } as CustomAppearancePalette),
      )
    },
    [draft, onDraftChange],
  )

  const resetToPreset = useCallback(() => {
    onDraftChange(setCustomBasePreset(draft, draft.custom.basePreset, true))
  }, [draft, onDraftChange])

  const cancel = useCallback(() => {
    const saved = persistedRef.current
    onDraftChange(saved)
    void persistWebAppearancePreferences(saved).then(() => {
      onClose?.()
    })
  }, [onClose, onDraftChange])

  const save = useCallback(async () => {
    setSaving(true)
    setStatus(null)
    let activeSavedPresetId = draft.activeSavedPresetId ?? null
    if (activeSavedPresetId) {
      const match = listSavedCustomPresets(draft).find((row) => row.id === activeSavedPresetId)
      if (!match || !savedPresetMatchesCustom(match, draft.custom)) {
        activeSavedPresetId = null
      }
    }
    const next = { ...draft, mode: "custom" as const, activeSavedPresetId }
    const result = await persistWebAppearancePreferences(next)
    syncPersistedRef(next)
    setStatus(result.message ?? "Saved.")
    setSaving(false)
    onClose?.()
  }, [draft, onClose])

  const hasUnsavedEdits = draftHasUnsavedColorEdits(draft, persisted)

  return (
    <div className="min-w-0 space-y-3" data-testid="appearance.custom-editor">
      <CustomAppearanceSavedPresets
        draft={draft}
        persisted={persisted}
        onDraftChange={onDraftChange}
        onPersistedChange={syncPersistedRef}
        onStatus={setStatus}
      />

      <div className={SETTINGS_V2_PROFILE_PANEL_SECTION}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className={SETTINGS_V2_PROFILE_SECTION_HEADING}>Custom colors</h3>
          {hasUnsavedEdits ? (
            <span className="tt-settings-v2-appearance-unsaved-badge">Unsaved</span>
          ) : null}
        </div>
        <p className="tt-settings-v2-body-muted mt-1 max-w-prose">
          Text colors you pick may be adjusted automatically so they stay readable on your page
          and card surfaces. The live preview shows the colors actually used in the app.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {PRESET_OPTIONS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`rounded-lg border px-3 py-1.5 text-sm transition ${
                draft.custom.basePreset === p.id
                  ? "border-accent bg-accent-soft text-foreground"
                  : "border-border bg-surface-secondary text-muted-foreground hover:bg-surface-hover"
              }`}
              onClick={() => onDraftChange(setCustomBasePreset(draft, p.id, false))}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={`${SETTINGS_V2_BTN_SECONDARY} px-3 py-2 text-sm`}
            onClick={() =>
              onDraftChange(setCustomBasePreset(draft, draft.custom.basePreset, true))
            }
          >
            Load preset colors
          </button>
          <button
            type="button"
            className={`${SETTINGS_V2_BTN_PRIMARY} px-3 py-2 text-sm disabled:opacity-50`}
            disabled={saving || !hasUnsavedEdits}
            onClick={() => void save()}
          >
            Save colors
          </button>
          <button
            type="button"
            className={`${SETTINGS_V2_BTN_SECONDARY} px-3 py-2 text-sm`}
            onClick={cancel}
          >
            Cancel
          </button>
          <button
            type="button"
            className="rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-surface-hover hover:text-foreground"
            onClick={resetToPreset}
          >
            Reset to preset
          </button>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {CUSTOM_APPEARANCE_PALETTE_KEYS.map((key) => (
          <ColorField
            key={key}
            label={CUSTOM_PALETTE_LABELS[key]}
            value={draft.custom.tokens[key]}
            onChange={(v) => setToken(key, v)}
          />
        ))}
      </div>

      {status ? <p className="text-sm text-muted-foreground">{status}</p> : null}
    </div>
  )
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  const picker = value.startsWith("#") && value.length >= 7 ? value.slice(0, 7) : "#000000"
  return (
    <label className="flex items-center gap-3 rounded-lg border border-border bg-surface-secondary px-3 py-2.5">
      <input
        type="color"
        value={picker}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-9 shrink-0 cursor-pointer rounded border border-border bg-transparent"
        aria-label={`${label} color picker`}
      />
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-medium text-foreground">{label}</span>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="mt-0.5 w-full bg-transparent font-mono text-xs text-muted-foreground outline-none"
          spellCheck={false}
          aria-label={`${label} hex`}
        />
      </span>
    </label>
  )
}