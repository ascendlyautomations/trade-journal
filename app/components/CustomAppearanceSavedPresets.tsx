"use client"

import { useCallback, useState } from "react"
import { Pencil, Trash2 } from "lucide-react"
import {
  SETTINGS_V2_BTN_SECONDARY,
  SETTINGS_V2_PROFILE_SECTION_HEADING,
} from "@/app/components/settings/settingsV2Chrome"
import { MAX_SAVED_CUSTOM_PRESETS, type WebAppearancePreferencesV1 } from "@/lib/webAppearance/types.ts"
import { parseWebAppearancePreferences } from "@/lib/webAppearance/validate.ts"
import {
  applySavedCustomPreset,
  deleteSavedCustomPreset,
  draftHasUnsavedColorEdits,
  isActiveSavedPreset,
  listSavedCustomPresets,
} from "@/lib/webAppearance/savedCustomPresets.ts"
import { persistWebAppearancePreferences } from "@/lib/webAppearance/persistClientPreferences.ts"
import type { SavedCustomAppearancePreset } from "@/lib/webAppearance/types.ts"

const SWATCH_KEYS = ["page", "surface", "accent", "accentSecondary", "positive", "negative"] as const

type Props = {
  draft: WebAppearancePreferencesV1
  persisted: WebAppearancePreferencesV1
  editingPresetId: string | null
  onDraftChange: (next: WebAppearancePreferencesV1) => void
  onPersistedChange: (next: WebAppearancePreferencesV1) => void
  onEditPreset: (presetId: string) => void
  onClearPresetEditing: () => void
  onStatus: (message: string | null) => void
}

export default function CustomAppearanceSavedPresets({
  draft,
  persisted,
  editingPresetId,
  onDraftChange,
  onPersistedChange,
  onEditPreset,
  onClearPresetEditing,
  onStatus,
}: Props) {
  const presets = listSavedCustomPresets(draft)
  const slotsFull = presets.length >= MAX_SAVED_CUSTOM_PRESETS
  const hasUnsavedEdits = draftHasUnsavedColorEdits(draft, persisted)
  const [busyId, setBusyId] = useState<string | null>(null)

  const commitApplied = useCallback(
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
    await commitApplied(result.prefs)
  }

  async function handleDelete(presetId: string) {
    setBusyId(presetId)
    onStatus(null)
    const result = deleteSavedCustomPreset(persisted, presetId)
    setBusyId(null)
    if (!result.ok) {
      onStatus(result.message)
      return
    }
    const merged = parseWebAppearancePreferences({
      ...persisted,
      savedCustomPresets: result.prefs.savedCustomPresets,
      activeSavedPresetId: result.prefs.activeSavedPresetId,
    })
    await persistWebAppearancePreferences(merged)
    onPersistedChange(merged)
    onDraftChange({
      ...draft,
      savedCustomPresets: merged.savedCustomPresets,
      activeSavedPresetId: merged.activeSavedPresetId,
      custom: editingPresetId === presetId ? merged.custom : draft.custom,
    })
    if (editingPresetId === presetId) {
      onClearPresetEditing()
    }
    onStatus(null)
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
              editing={editingPresetId === preset.id}
              onApply={() => void handleApply(preset.id)}
              onEdit={() => onEditPreset(preset.id)}
              onDelete={() => void handleDelete(preset.id)}
            />
          ))
        )}
      </ul>
    </section>
  )
}

function SavedPresetRow({
  preset,
  draft,
  busy,
  editing,
  onApply,
  onEdit,
  onDelete,
}: {
  preset: SavedCustomAppearancePreset
  draft: WebAppearancePreferencesV1
  busy: boolean
  editing: boolean
  onApply: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const active = isActiveSavedPreset(draft, preset.id)

  return (
    <li
      className={`tt-settings-v2-appearance-saved-presets__row${
        active ? " tt-settings-v2-appearance-saved-presets__row--active" : ""
      }${editing ? " tt-settings-v2-appearance-saved-presets__row--editing" : ""}`}
      data-testid={`appearance.saved-presets.row.${preset.id}`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="tt-settings-v2-appearance-saved-presets__name">{preset.name}</span>
          {active ? (
            <span className="tt-settings-v2-appearance-saved-presets__active-pill">Active</span>
          ) : null}
          {editing ? (
            <span className="tt-settings-v2-appearance-saved-presets__active-pill">Editing</span>
          ) : null}
        </div>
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
      <div className="tt-settings-v2-appearance-saved-presets__actions">
        <button
          type="button"
          className={`${SETTINGS_V2_BTN_SECONDARY} tt-settings-v2-appearance-saved-presets__action-btn tt-settings-v2-appearance-saved-presets__action-btn--apply text-xs`}
          disabled={busy}
          onClick={onApply}
        >
          Apply
        </button>
        <button
          type="button"
          className={`${SETTINGS_V2_BTN_SECONDARY} tt-settings-v2-appearance-saved-presets__action-btn tt-settings-v2-appearance-saved-presets__action-btn--icon text-xs`}
          disabled={busy}
          onClick={onEdit}
          aria-label={`Edit ${preset.name}`}
          aria-pressed={editing}
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden />
        </button>
        <button
          type="button"
          className={`${SETTINGS_V2_BTN_SECONDARY} tt-settings-v2-appearance-saved-presets__action-btn tt-settings-v2-appearance-saved-presets__action-btn--icon text-xs`}
          disabled={busy}
          onClick={onDelete}
          aria-label={`Delete ${preset.name}`}
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>
    </li>
  )
}