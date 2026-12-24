"use client"

import { useCallback, useRef, useState } from "react"
import CustomAppearanceSavedPresets from "@/app/components/CustomAppearanceSavedPresets"
import { readWebAppearancePreferences } from "@/lib/webAppearance"
import {
  CUSTOM_APPEARANCE_PALETTE_KEYS,
  CUSTOM_PALETTE_LABELS,
  type CustomAppearancePalette,
  type CustomAppearancePaletteKey,
} from "@/lib/webAppearance/customPalette.ts"
import { normalizeHexColor } from "@/lib/webAppearance/colorMath.ts"
import { persistWebAppearancePreferences } from "@/lib/webAppearance/persistClientPreferences.ts"
import { updateCustomTokens } from "@/lib/webAppearance/preferences.ts"
import type { WebAppearancePreferencesV1 } from "@/lib/webAppearance/types.ts"
import {
  SETTINGS_V2_BTN_PRIMARY,
  SETTINGS_V2_BTN_SECONDARY,
  SETTINGS_V2_INPUT,
  SETTINGS_V2_PROFILE_INPUT,
  SETTINGS_V2_PROFILE_PANEL_SECTION,
  SETTINGS_V2_PROFILE_SECTION_HEADING,
} from "@/app/components/settings/settingsV2Chrome"
import {
  draftHasUnsavedColorEdits,
  draftWithPresetColorsForEditing,
  listSavedCustomPresets,
  mergeSavedPresetLibrary,
  saveCustomPresetWithTokens,
  savedPresetMatchesCustom,
  updateSavedCustomPresetRecord,
} from "@/lib/webAppearance/savedCustomPresets.ts"
import { MAX_SAVED_CUSTOM_PRESETS } from "@/lib/webAppearance/types.ts"

type Props = {
  draft: WebAppearancePreferencesV1
  onDraftChange: (next: WebAppearancePreferencesV1) => void
  onClose?: () => void
}

export default function CustomAppearanceEditor({ draft, onDraftChange }: Props) {
  const [persisted, setPersisted] = useState(() => readWebAppearancePreferences())
  const persistedRef = useRef(persisted)
  const [status, setStatus] = useState<string | null>(null)
  const [savingColors, setSavingColors] = useState(false)
  const [savingPreset, setSavingPreset] = useState(false)
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null)
  const [presetName, setPresetName] = useState("")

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

  const exitPresetEditing = useCallback(() => {
    setEditingPresetId(null)
    setPresetName("")
  }, [])

  const cancel = useCallback(() => {
    const saved = persistedRef.current
    onDraftChange(saved)
    exitPresetEditing()
    setStatus(null)
  }, [exitPresetEditing, onDraftChange])

  const saveColors = useCallback(async () => {
    setSavingColors(true)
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
    setSavingColors(false)
  }, [draft])

  const hasUnsavedColorEdits = draftHasUnsavedColorEdits(draft, persisted)
  const presetSlotsFull = listSavedCustomPresets(persisted).length >= MAX_SAVED_CUSTOM_PRESETS
  const canSaveNewPreset = !editingPresetId && !presetSlotsFull && presetName.trim().length > 0
  const canUpdatePreset = Boolean(editingPresetId && presetName.trim().length > 0)

  const saveOrUpdatePreset = useCallback(async () => {
    setSavingPreset(true)
    setStatus(null)
    const applied = persistedRef.current
    const result = editingPresetId
      ? updateSavedCustomPresetRecord(
          applied,
          editingPresetId,
          presetName,
          draft.custom.tokens,
        )
      : saveCustomPresetWithTokens(applied, presetName, draft.custom.tokens)
    setSavingPreset(false)
    if (!result.ok) {
      setStatus(result.message)
      return
    }
    const merged = mergeSavedPresetLibrary(applied, result.prefs)
    const persistResult = await persistWebAppearancePreferences(merged)
    syncPersistedRef(merged)
    onDraftChange({
      ...draft,
      savedCustomPresets: merged.savedCustomPresets,
    })
    if (!editingPresetId && result.presetId) {
      setEditingPresetId(result.presetId)
    }
    setStatus(persistResult.message ?? "Preset saved.")
  }, [draft.custom, editingPresetId, presetName])

  const startEditingPreset = useCallback(
    (presetId: string) => {
      setStatus(null)
      const result = draftWithPresetColorsForEditing(draft, presetId)
      if (!result.ok || !result.preset) {
        setStatus(result.message)
        return
      }
      onDraftChange({
        ...result.prefs,
        activeSavedPresetId: persistedRef.current.activeSavedPresetId,
      })
      setEditingPresetId(presetId)
      setPresetName(result.preset.name)
    },
    [draft, onDraftChange],
  )

  return (
    <div className="min-w-0 space-y-4" data-testid="appearance.custom-editor">
      <div className={SETTINGS_V2_PROFILE_PANEL_SECTION}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className={SETTINGS_V2_PROFILE_SECTION_HEADING}>Custom colors</h3>
          {hasUnsavedColorEdits ? (
            <span className="tt-settings-v2-appearance-unsaved-badge">Unsaved</span>
          ) : null}
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {CUSTOM_APPEARANCE_PALETTE_KEYS.map((key) => (
            <ColorField
              key={key}
              label={CUSTOM_PALETTE_LABELS[key]}
              value={draft.custom.tokens[key]}
              onChange={(v) => setToken(key, v)}
            />
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-stretch gap-2">
          <input
            type="text"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="Name your preset"
            maxLength={40}
            disabled={!editingPresetId && presetSlotsFull}
            className={`${SETTINGS_V2_INPUT} ${SETTINGS_V2_PROFILE_INPUT} min-w-0 flex-1`}
            aria-label="Preset name"
            data-testid="appearance.preset-name"
          />
          <button
            type="button"
            className={`${SETTINGS_V2_BTN_PRIMARY} shrink-0 px-3 py-2 text-sm disabled:opacity-50`}
            disabled={
              savingPreset || (editingPresetId ? !canUpdatePreset : !canSaveNewPreset)
            }
            onClick={() => void saveOrUpdatePreset()}
            data-testid={
              editingPresetId ? "appearance.update-preset" : "appearance.save-preset"
            }
          >
            {editingPresetId ? "Update preset" : "Save preset"}
          </button>
        </div>

        <div className="mt-2 flex gap-2">
          <button
            type="button"
            className={`${SETTINGS_V2_BTN_SECONDARY} shrink-0 px-3 py-2 text-sm`}
            onClick={cancel}
          >
            Cancel
          </button>
          <button
            type="button"
            className={`${SETTINGS_V2_BTN_PRIMARY} min-w-0 flex-1 px-3 py-2 text-sm disabled:opacity-50`}
            disabled={savingColors || !hasUnsavedColorEdits}
            onClick={() => void saveColors()}
          >
            Save colors
          </button>
        </div>
      </div>

      <CustomAppearanceSavedPresets
        draft={draft}
        persisted={persisted}
        editingPresetId={editingPresetId}
        onDraftChange={onDraftChange}
        onPersistedChange={syncPersistedRef}
        onEditPreset={startEditingPreset}
        onClearPresetEditing={exitPresetEditing}
        onStatus={setStatus}
      />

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