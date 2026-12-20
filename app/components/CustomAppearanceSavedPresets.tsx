"use client"

import { useCallback, useState } from "react"
import { Pencil, Trash2 } from "lucide-react"
import {
  SETTINGS_V2_BTN_PRIMARY,
  SETTINGS_V2_BTN_SECONDARY,
  SETTINGS_V2_INPUT,
  SETTINGS_V2_PROFILE_INPUT,
  SETTINGS_V2_PROFILE_SECTION_HEADING,
} from "@/app/components/settings/settingsV2Chrome"
import { MAX_SAVED_CUSTOM_PRESETS, type WebAppearancePreferencesV1 } from "@/lib/webAppearance/types.ts"
import {
  applySavedCustomPreset,
  deleteSavedCustomPreset,
  draftHasUnsavedColorEdits,
  isActiveSavedPreset,
  listSavedCustomPresets,
  renameSavedCustomPreset,
  savedPresetMatchesCustom,
  saveCurrentCustomAsNewPreset,
  updateSavedCustomPresetFromDraft,
} from "@/lib/webAppearance/savedCustomPresets.ts"
import { persistWebAppearancePreferences } from "@/lib/webAppearance/persistClientPreferences.ts"
import type { SavedCustomAppearancePreset } from "@/lib/webAppearance/types.ts"

const SWATCH_KEYS = ["page", "surface", "accent", "positive", "negative"] as const

type Props = {
  draft: WebAppearancePreferencesV1
  persisted: WebAppearancePreferencesV1
  onDraftChange: (next: WebAppearancePreferencesV1) => void
  onPersistedChange: (next: WebAppearancePreferencesV1) => void
  onStatus: (message: string | null) => void
}

export default function CustomAppearanceSavedPresets({
  draft,
  persisted,
  onDraftChange,
  onPersistedChange,
  onStatus,
}: Props) {
  const presets = listSavedCustomPresets(draft)
  const slotsFull = presets.length >= MAX_SAVED_CUSTOM_PRESETS
  const hasUnsavedEdits = draftHasUnsavedColorEdits(draft, persisted)
  const [newName, setNewName] = useState("")
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState("")
  const [busyId, setBusyId] = useState<string | null>(null)

  const commit = useCallback(
    async (next: WebAppearancePreferencesV1) => {
      onDraftChange(next)
      const result = await persistWebAppearancePreferences(next)
      onPersistedChange(next)
      onStatus(result.message ?? null)
    },
    [onDraftChange, onPersistedChange, onStatus],
  )

  async function handleApply(presetId: string) {
    setBusyId(presetId)
    onStatus(null)
    const result = applySavedCustomPreset(draft, presetId)
    setBusyId(null)
    if (!result.ok) {
      onStatus(result.message)
      return
    }
    await commit(result.prefs)
  }

  async function handleSaveAsNew() {
    onStatus(null)
    const result = saveCurrentCustomAsNewPreset(draft, newName)
    if (!result.ok) {
      onStatus(result.message)
      return
    }
    setNewName("")
    await commit(result.prefs)
  }

  async function handleUpdate(presetId: string) {
    setBusyId(presetId)
    onStatus(null)
    const result = updateSavedCustomPresetFromDraft(draft, presetId)
    setBusyId(null)
    if (!result.ok) {
      onStatus(result.message)
      return
    }
    await commit(result.prefs)
  }

  async function handleDelete(presetId: string) {
    setBusyId(presetId)
    onStatus(null)
    const result = deleteSavedCustomPreset(draft, presetId)
    setBusyId(null)
    if (!result.ok) {
      onStatus(result.message)
      return
    }
    await commit(result.prefs)
  }

  async function handleRename(presetId: string) {
    onStatus(null)
    const result = renameSavedCustomPreset(draft, presetId, renameValue)
    if (!result.ok) {
      onStatus(result.message)
      return
    }
    setRenamingId(null)
    setRenameValue("")
    await commit(result.prefs)
  }

  return (
    <section
      className="tt-settings-v2-appearance-saved-presets"
      data-testid="appearance.saved-presets"
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="min-w-0">
          <h3 className={SETTINGS_V2_PROFILE_SECTION_HEADING}>Saved custom presets</h3>
          <p className="tt-settings-v2-appearance-saved-presets__hint">
            {slotsFull
              ? "Three slots in use — update or delete a preset to save another."
              : `Save up to ${MAX_SAVED_CUSTOM_PRESETS} named palettes.`}
          </p>
        </div>
        {hasUnsavedEdits ? (
          <span className="tt-settings-v2-appearance-unsaved-badge" data-testid="appearance.unsaved">
            Unsaved color edits
          </span>
        ) : null}
      </div>

      <ul className="tt-settings-v2-appearance-saved-presets__list">
        {presets.length === 0 ? (
          <li className="tt-settings-v2-appearance-saved-presets__empty">
            No saved presets yet.
          </li>
        ) : (
          presets.map((preset) => (
            <SavedPresetRow
              key={preset.id}
              preset={preset}
              draft={draft}
              busy={busyId === preset.id}
              renaming={renamingId === preset.id}
              renameValue={renameValue}
              onRenameValueChange={setRenameValue}
              onStartRename={() => {
                setRenamingId(preset.id)
                setRenameValue(preset.name)
              }}
              onCancelRename={() => {
                setRenamingId(null)
                setRenameValue("")
              }}
              onConfirmRename={() => void handleRename(preset.id)}
              onApply={() => void handleApply(preset.id)}
              onUpdate={() => void handleUpdate(preset.id)}
              onDelete={() => void handleDelete(preset.id)}
            />
          ))
        )}
      </ul>

      <div className="tt-settings-v2-appearance-saved-presets__new">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Preset name"
          maxLength={40}
          disabled={slotsFull}
          className={`${SETTINGS_V2_INPUT} ${SETTINGS_V2_PROFILE_INPUT} max-w-[14rem]`}
          aria-label="Name for new custom preset"
          data-testid="appearance.saved-presets.new-name"
        />
        <button
          type="button"
          className={`${SETTINGS_V2_BTN_PRIMARY} px-3 py-2 text-sm disabled:opacity-50`}
          disabled={slotsFull || !newName.trim()}
          onClick={() => void handleSaveAsNew()}
          data-testid="appearance.saved-presets.save-new"
        >
          Save as new preset
        </button>
      </div>
    </section>
  )
}

function SavedPresetRow({
  preset,
  draft,
  busy,
  renaming,
  renameValue,
  onRenameValueChange,
  onStartRename,
  onCancelRename,
  onConfirmRename,
  onApply,
  onUpdate,
  onDelete,
}: {
  preset: SavedCustomAppearancePreset
  draft: WebAppearancePreferencesV1
  busy: boolean
  renaming: boolean
  renameValue: string
  onRenameValueChange: (value: string) => void
  onStartRename: () => void
  onCancelRename: () => void
  onConfirmRename: () => void
  onApply: () => void
  onUpdate: () => void
  onDelete: () => void
}) {
  const active = isActiveSavedPreset(draft, preset.id)
  const draftMatches = savedPresetMatchesCustom(preset, draft.custom)
  const showUpdate = !active || !draftMatches

  return (
    <li
      className={`tt-settings-v2-appearance-saved-presets__row${
        active ? " tt-settings-v2-appearance-saved-presets__row--active" : ""
      }`}
      data-testid={`appearance.saved-presets.row.${preset.id}`}
    >
      <div className="min-w-0 flex-1">
        {renaming ? (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={renameValue}
              onChange={(e) => onRenameValueChange(e.target.value)}
              maxLength={40}
              className={`${SETTINGS_V2_INPUT} ${SETTINGS_V2_PROFILE_INPUT} max-w-[12rem]`}
              aria-label="Rename preset"
            />
            <button
              type="button"
              className={`${SETTINGS_V2_BTN_PRIMARY} px-2.5 py-1.5 text-xs`}
              onClick={onConfirmRename}
            >
              Save name
            </button>
            <button
              type="button"
              className={`${SETTINGS_V2_BTN_SECONDARY} px-2.5 py-1.5 text-xs`}
              onClick={onCancelRename}
            >
              Cancel
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <span className="tt-settings-v2-appearance-saved-presets__name">{preset.name}</span>
            {active ? (
              <span className="tt-settings-v2-appearance-saved-presets__active-pill">Active</span>
            ) : null}
          </div>
        )}
        <div className="tt-settings-v2-appearance-saved-presets__swatches" aria-hidden>
          {SWATCH_KEYS.map((key) => (
            <span
              key={key}
              className="tt-settings-v2-appearance-saved-presets__swatch"
              style={{ backgroundColor: preset.tokens[key] }}
            />
          ))}
        </div>
      </div>
      {!renaming ? (
        <div className="tt-settings-v2-appearance-saved-presets__actions">
          <button
            type="button"
            className={`${SETTINGS_V2_BTN_SECONDARY} px-2.5 py-1.5 text-xs`}
            disabled={busy}
            onClick={onApply}
          >
            Apply
          </button>
          {showUpdate ? (
            <button
              type="button"
              className={`${SETTINGS_V2_BTN_SECONDARY} px-2.5 py-1.5 text-xs`}
              disabled={busy}
              onClick={onUpdate}
            >
              Update
            </button>
          ) : null}
          <button
            type="button"
            className={`${SETTINGS_V2_BTN_SECONDARY} px-2 py-1.5 text-xs`}
            disabled={busy}
            onClick={onStartRename}
            aria-label={`Rename ${preset.name}`}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden />
          </button>
          <button
            type="button"
            className={`${SETTINGS_V2_BTN_SECONDARY} px-2 py-1.5 text-xs`}
            disabled={busy}
            onClick={onDelete}
            aria-label={`Delete ${preset.name}`}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
      ) : null}
    </li>
  )
}