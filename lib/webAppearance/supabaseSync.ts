import { supabase } from "@/lib/supabaseClient"
import { parseWebAppearancePreferences, preferencesForSupabase } from "./validate.ts"
import type { WebAppearancePreferencesV1 } from "./types.ts"

const COLUMN = "web_appearance_preferences" as const

export async function fetchWebAppearancePreferencesForUser(
  userId: string,
): Promise<WebAppearancePreferencesV1 | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select(COLUMN)
    .eq("id", userId)
    .maybeSingle()
  if (error || !data) return null
  const raw = (data as { web_appearance_preferences?: unknown }).web_appearance_preferences
  if (raw == null) return null
  return parseWebAppearancePreferences(raw)
}

export async function saveWebAppearancePreferencesForUser(
  userId: string,
  prefs: WebAppearancePreferencesV1,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const payload = preferencesForSupabase(prefs)
  const { error } = await supabase
    .from("profiles")
    .update({ web_appearance_preferences: payload })
    .eq("id", userId)
  if (error) return { ok: false, message: error.message }
  return { ok: true }
}