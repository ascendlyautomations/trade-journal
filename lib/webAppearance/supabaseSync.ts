import { getCoalescedSupabaseUserId } from "@/lib/supabaseAuthCoalesce.ts"
import { supabase } from "@/lib/supabaseClient"
import { parseWebAppearancePreferences, preferencesForSupabase } from "./validate.ts"
import type { WebAppearancePreferencesV1 } from "./types.ts"

const COLUMN = "web_appearance_preferences" as const

export async function fetchWebAppearancePreferencesForUser(
  userId: string,
): Promise<WebAppearancePreferencesV1 | null> {
  const sessionUserId = await getCoalescedSupabaseUserId()
  if (!sessionUserId || sessionUserId !== userId) return null

  const rpc = supabase.rpc.bind(supabase) as (
    fn: "profile_web_appearance_preferences_for_owner",
  ) => ReturnType<typeof supabase.rpc>
  const { data: raw, error } = await rpc("profile_web_appearance_preferences_for_owner")
  if (error || raw == null) return null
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