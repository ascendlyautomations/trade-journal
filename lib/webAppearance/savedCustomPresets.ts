import type { CustomAppearancePalette } from "./customPalette.ts"
import {
  MAX_SAVED_CUSTOM_PRESETS,
  type SavedCustomAppearancePreset,
  type WebAppearanceCustomState,
  type WebAppearancePreferencesV1,
} from "./types.ts"
import { parseWebAppearancePreferences, sanitizePresetName } from "./validate.ts"

export type SavedPresetMutationResult =
  | { ok: true; prefs: WebAppearancePreferencesV1 }
  | { ok: false; code: "limit_reached" | "not_found" | "invalid_name"; message: string }

export function listSavedCustomPresets(
  prefs: WebAppearancePreferencesV1,
): SavedCustomAppearancePreset[] {
  return prefs.savedCustomPresets ?? []
}

export function customAppearanceStatesEqual(
  a: WebAppearanceCustomState,
  b: WebAppearanceCustomState,
): boolean {
  if (a.basePreset !== b.basePreset) return false
  const keys = Object.keys(a.tokens) as (keyof CustomAppearancePalette)[]
  return keys.every((key) => a.tokens[key] === b.tokens[key])
}

export function savedPresetMatchesCustom(
  preset: SavedCustomAppearancePreset,
  custom: WebAppearanceCustomState,
): boolean {
  return customAppearanceStatesEqual(
    { basePreset: preset.basePreset, tokens: preset.tokens },
    custom,
  )
}

export function isActiveSavedPreset(
  prefs: WebAppearancePreferencesV1,
  presetId: string,
): boolean {
  const active = prefs.activeSavedPresetId
  if (!active || active !== presetId) return false
  const preset = listSavedCustomPresets(prefs).find((row) => row.id === presetId)
  if (!preset) return false
  return savedPresetMatchesCustom(preset, prefs.custom)
}

export function draftHasUnsavedColorEdits(
  draft: WebAppearancePreferencesV1,
  persisted: WebAppearancePreferencesV1,
): boolean {
  return !customAppearanceStatesEqual(draft.custom, persisted.custom)
}

export function clearActiveSavedPresetId(
  prefs: WebAppearancePreferencesV1,
): WebAppearancePreferencesV1 {
  if (!prefs.activeSavedPresetId) return prefs
  return parseWebAppearancePreferences({
    ...prefs,
    activeSavedPresetId: null,
  })
}

function snapshotFromCustom(
  custom: WebAppearanceCustomState,
  name: string,
  id: string,
): SavedCustomAppearancePreset {
  return {
    id,
    name,
    basePreset: custom.basePreset,
    tokens: { ...custom.tokens },
    updatedAt: new Date().toISOString(),
  }
}

export function applySavedCustomPreset(
  prefs: WebAppearancePreferencesV1,
  presetId: string,
): SavedPresetMutationResult {
  const preset = listSavedCustomPresets(prefs).find((row) => row.id === presetId)
  if (!preset) {
    return { ok: false, code: "not_found", message: "Preset not found." }
  }
  const next = parseWebAppearancePreferences({
    ...prefs,
    mode: "custom",
    custom: { basePreset: preset.basePreset, tokens: { ...preset.tokens } },
    activeSavedPresetId: preset.id,
  })
  return { ok: true, prefs: next }
}

export function saveCurrentCustomAsNewPreset(
  prefs: WebAppearancePreferencesV1,
  rawName: string,
  idFactory: () => string = () => crypto.randomUUID(),
): SavedPresetMutationResult {
  const name = sanitizePresetName(rawName)
  if (!name) {
    return { ok: false, code: "invalid_name", message: "Enter a preset name." }
  }
  const existing = listSavedCustomPresets(prefs)
  if (existing.length >= MAX_SAVED_CUSTOM_PRESETS) {
    return {
      ok: false,
      code: "limit_reached",
      message: "You can save up to 3 custom presets. Update or delete one to add another.",
    }
  }
  const snapshot = snapshotFromCustom(prefs.custom, name, idFactory())
  const next = parseWebAppearancePreferences({
    ...prefs,
    mode: "custom",
    savedCustomPresets: [...existing, snapshot],
    activeSavedPresetId: snapshot.id,
  })
  return { ok: true, prefs: next }
}

export function updateSavedCustomPresetFromDraft(
  prefs: WebAppearancePreferencesV1,
  presetId: string,
): SavedPresetMutationResult {
  const existing = listSavedCustomPresets(prefs)
  const index = existing.findIndex((row) => row.id === presetId)
  if (index < 0) {
    return { ok: false, code: "not_found", message: "Preset not found." }
  }
  const current = existing[index]!
  const updated: SavedCustomAppearancePreset = {
    ...current,
    basePreset: prefs.custom.basePreset,
    tokens: { ...prefs.custom.tokens },
    updatedAt: new Date().toISOString(),
  }
  const savedCustomPresets = [...existing]
  savedCustomPresets[index] = updated
  const next = parseWebAppearancePreferences({
    ...prefs,
    mode: "custom",
    savedCustomPresets,
    activeSavedPresetId: presetId,
  })
  return { ok: true, prefs: next }
}

export function renameSavedCustomPreset(
  prefs: WebAppearancePreferencesV1,
  presetId: string,
  rawName: string,
): SavedPresetMutationResult {
  const name = sanitizePresetName(rawName)
  if (!name) {
    return { ok: false, code: "invalid_name", message: "Enter a preset name." }
  }
  const existing = listSavedCustomPresets(prefs)
  const index = existing.findIndex((row) => row.id === presetId)
  if (index < 0) {
    return { ok: false, code: "not_found", message: "Preset not found." }
  }
  const savedCustomPresets = [...existing]
  savedCustomPresets[index] = {
    ...savedCustomPresets[index]!,
    name,
    updatedAt: new Date().toISOString(),
  }
  return {
    ok: true,
    prefs: parseWebAppearancePreferences({ ...prefs, savedCustomPresets }),
  }
}

export function deleteSavedCustomPreset(
  prefs: WebAppearancePreferencesV1,
  presetId: string,
): SavedPresetMutationResult {
  const existing = listSavedCustomPresets(prefs)
  const nextList = existing.filter((row) => row.id !== presetId)
  if (nextList.length === existing.length) {
    return { ok: false, code: "not_found", message: "Preset not found." }
  }
  const activeSavedPresetId =
    prefs.activeSavedPresetId === presetId ? null : (prefs.activeSavedPresetId ?? null)
  return {
    ok: true,
    prefs: parseWebAppearancePreferences({
      ...prefs,
      savedCustomPresets: nextList,
      activeSavedPresetId,
    }),
  }
}