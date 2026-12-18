import {
  CUSTOM_APPEARANCE_PALETTE_KEYS,
  defaultCustomPalette,
  type CustomAppearancePalette,
} from "./customPalette.ts"
import { normalizeHexColor } from "./colorMath.ts"
import {
  MAX_SAVED_CUSTOM_PRESETS,
  WEB_APPEARANCE_MODES,
  WEB_APPEARANCE_PRESETS,
  type SavedCustomAppearancePreset,
  type WebAppearanceCustomState,
  type WebAppearanceMode,
  type WebAppearancePreferencesV1,
  type WebAppearancePreset,
} from "./types.ts"

const PRESET_NAME_MAX = 40
const PRESET_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function sanitizePresetName(raw: unknown): string | null {
  if (typeof raw !== "string") return null
  const trimmed = raw.trim().replace(/\s+/g, " ")
  if (!trimmed || trimmed.length > PRESET_NAME_MAX) return null
  return trimmed
}

function sanitizePresetId(raw: unknown): string | null {
  if (typeof raw !== "string") return null
  const id = raw.trim()
  return PRESET_ID_PATTERN.test(id) ? id : null
}

export function sanitizeSavedCustomPresets(raw: unknown): SavedCustomAppearancePreset[] {
  if (!Array.isArray(raw)) return []
  const out: SavedCustomAppearancePreset[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    if (out.length >= MAX_SAVED_CUSTOM_PRESETS) break
    if (!item || typeof item !== "object") continue
    const obj = item as Record<string, unknown>
    const id = sanitizePresetId(obj.id)
    const name = sanitizePresetName(obj.name)
    if (!id || !name || seen.has(id)) continue
    const basePreset = isWebAppearancePreset(String(obj.basePreset ?? ""))
      ? (obj.basePreset as WebAppearancePreset)
      : "dark"
    const tokens = sanitizeCustomPalette(obj.tokens, basePreset)
    const updatedAt =
      typeof obj.updatedAt === "string" && Number.isFinite(Date.parse(obj.updatedAt))
        ? obj.updatedAt
        : new Date(0).toISOString()
    out.push({ id, name, basePreset, tokens, updatedAt })
    seen.add(id)
  }
  return out
}

function sanitizeActiveSavedPresetId(
  raw: unknown,
  presets: SavedCustomAppearancePreset[],
): string | null {
  if (raw === null || raw === undefined || raw === "") return null
  const id = sanitizePresetId(raw)
  if (!id) return null
  return presets.some((row) => row.id === id) ? id : null
}

export function parseWebAppearanceMode(value: string | null | undefined): WebAppearanceMode {
  if (value === "light" || value === "og" || value === "dark" || value === "custom") return value
  return "dark"
}

export function isWebAppearancePreset(value: string): value is WebAppearancePreset {
  return (WEB_APPEARANCE_PRESETS as readonly string[]).includes(value)
}

export function sanitizeCustomPalette(
  partial: unknown,
  basePreset: WebAppearancePreset,
): CustomAppearancePalette {
  const defaults = defaultCustomPalette(basePreset)
  if (!partial || typeof partial !== "object") return defaults
  const input = partial as Record<string, unknown>
  const out = { ...defaults }
  for (const key of CUSTOM_APPEARANCE_PALETTE_KEYS) {
    const raw = input[key]
    if (typeof raw !== "string") continue
    const hex = normalizeHexColor(raw)
    if (hex) out[key] = hex.length === 9 ? hex.slice(0, 7) : hex
  }
  return out
}

export function sanitizeCustomState(value: unknown): WebAppearanceCustomState {
  const fallbackPreset: WebAppearancePreset = "dark"
  if (!value || typeof value !== "object") {
    return { basePreset: fallbackPreset, tokens: defaultCustomPalette(fallbackPreset) }
  }
  const obj = value as Record<string, unknown>
  const basePreset = isWebAppearancePreset(String(obj.basePreset ?? ""))
    ? (obj.basePreset as WebAppearancePreset)
    : fallbackPreset
  return {
    basePreset,
    tokens: sanitizeCustomPalette(obj.tokens, basePreset),
  }
}

export function defaultWebAppearancePreferences(): WebAppearancePreferencesV1 {
  return {
    version: 1,
    mode: "dark",
    custom: { basePreset: "dark", tokens: defaultCustomPalette("dark") },
    savedCustomPresets: [],
    activeSavedPresetId: null,
  }
}

/** Strict allowlist for Supabase JSON and localStorage. */
export function parseWebAppearancePreferences(raw: unknown): WebAppearancePreferencesV1 {
  const defaults = defaultWebAppearancePreferences()
  if (!raw || typeof raw !== "object") return defaults
  const obj = raw as Record<string, unknown>
  if (obj.version !== 1) return defaults
  const mode = parseWebAppearanceMode(
    typeof obj.mode === "string" ? obj.mode : defaults.mode,
  )
  if (!(WEB_APPEARANCE_MODES as readonly string[]).includes(mode)) {
    return defaults
  }
  const custom = sanitizeCustomState(obj.custom)
  const savedCustomPresets = sanitizeSavedCustomPresets(obj.savedCustomPresets)
  const activeSavedPresetId = sanitizeActiveSavedPresetId(
    obj.activeSavedPresetId,
    savedCustomPresets,
  )
  return {
    version: 1,
    mode,
    custom,
    savedCustomPresets,
    activeSavedPresetId,
  }
}

export function preferencesForSupabase(prefs: WebAppearancePreferencesV1): WebAppearancePreferencesV1 {
  return parseWebAppearancePreferences(prefs)
}