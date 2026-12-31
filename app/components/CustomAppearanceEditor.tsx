"use client"

import { useCallback, useRef, useState } from "react"
import CustomSelect from "@/app/components/CustomSelect"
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
import { loadCustomPaletteFromStarterPreset, updateCustomTokens } from "@/lib/webAppearance/preferences.ts"
import type { WebAppearancePreferencesV1, WebAppearancePreset } from "@/lib/webAppearance/types.ts"
import { APPEARANCE_GALLERY_OPTIONS } from "@/lib/webAppearance/builtinAppearanceOptions.ts"
import {
  SETTINGS_V2_BTN_PRIMARY,
  SETTINGS_V2_BTN_SECONDARY,
  SETTINGS_V2_INPUT,
  SETTINGS_V2_PROFILE_INPUT,
  SETTINGS_V2_LABEL,
  SETTINGS_V2_APPEARANCE_COLOR_FIELD,
  SETTINGS_V2_APPEARANCE_COLOR_SWATCH,
  SETTINGS_V2_APPEARANCE_EDITOR,
  SETTINGS_V2_BODY_MUTED,
  SETTINGS_V2_PROFILE_SECTION_HEADING,
  SETTINGS_V2_SELECT_TRIGGER,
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

const EDIT_FROM_PRESET_OPTIONS = APPEARANCE_GALLERY_OPTIONS.filter(
  (option) => option.id !== "custom",
).map((option) => ({
  label: option.label,
  value: option.id,
}))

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
  const [editFromPresetValue, setEditFromPresetValue] = useState("")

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

  const loadColorsFromBuiltInPreset = useCallback(
    (preset: WebAppearancePreset) => {
      setStatus(null)
      exitPresetEditing()
      onDraftChange(loadCustomPaletteFromStarterPreset(draft, preset))
      setEditFromPresetValue("")
    },
    [draft, exitPresetEditing, onDraftChange],
  )

  const startEditingPreset = useCallback(
    (presetId: string) => {
      setStatus(null)
      const result = draftWithPresetColorsForEditing(draft, presetId)
      if (!result.ok) {
        setStatus(result.message)
        return
      }
      if (!result.preset) {
        setStatus("Preset not found.")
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
    <div
      className={`min-w-0 space-y-4 ${SETTINGS_V2_APPEARANCE_EDITOR}`}
      data-testid="appearance.custom-editor"
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className={SETTINGS_V2_PROFILE_SECTION_HEADING}>Custom colors</h3>
          {hasUnsavedColorEdits ? (
            <span className="tt-settings-v2-appearance-unsaved-badge">Unsaved</span>
          ) : null}
        </div>

        <div className="mt-2.5 min-w-0" data-testid="appearance.edit-from-preset">
          <label htmlFor="appearance-edit-from-preset" className={SETTINGS_V2_LABEL}>
            Edit from preset
          </label>
          <CustomSelect
            id="appearance-edit-from-preset"
            value={editFromPresetValue}
            onChange={(presetId) => {
              setEditFromPresetValue(presetId)
              loadColorsFromBuiltInPreset(presetId as WebAppearancePreset)
            }}
            placeholder="Choose a built-in palette"
            options={EDIT_FROM_PRESET_OPTIONS}
            className="mt-1.5 w-full max-w-sm"
            triggerClassName={`${SETTINGS_V2_SELECT_TRIGGER} ${SETTINGS_V2_PROFILE_INPUT} h-9 py-1.5 text-xs`}
            aria-label="Edit from preset"
          />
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
            className={`${SETTINGS_V2_BTN_PRIMARY} !w-auto shrink-0 px-3 py-2 text-sm disabled:opacity-50`}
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
            className={`${SETTINGS_V2_BTN_PRIMARY} !w-auto min-w-0 flex-1 px-3 py-2 text-sm disabled:opacity-50`}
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

      {status ? <p className={`text-sm ${SETTINGS_V2_BODY_MUTED}`}>{status}</p> : null}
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
    <label className={SETTINGS_V2_APPEARANCE_COLOR_FIELD}>
      <input
        type="color"
        value={picker}
        onChange={(e) => onChange(e.target.value)}
        className={SETTINGS_V2_APPEARANCE_COLOR_SWATCH}
        aria-label={`${label} color picker`}
      />
      <span className="tt-settings-v2-appearance-color-field__body min-w-0 flex-1">
        <span className="tt-settings-v2-appearance-color-field__label">{label}</span>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="tt-settings-v2-appearance-color-field__hex"
          spellCheck={false}
          aria-label={`${label} hex`}
        />
      </span>
    </label>
  )
}