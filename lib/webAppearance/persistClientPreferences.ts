import {
  WEB_APPEARANCE_CHANGE_EVENT,
  applyWebAppearanceForPath,
  writeWebAppearancePreferencesLocal,
} from "@/lib/webAppearance"
import { saveWebAppearancePreferencesForUser } from "./supabaseSync.ts"
import type { WebAppearancePreferencesV1 } from "./types.ts"

export async function persistWebAppearancePreferences(
  prefs: WebAppearancePreferencesV1,
): Promise<{ ok: true; message?: string } | { ok: false; message: string }> {
  writeWebAppearancePreferencesLocal(prefs)
  applyWebAppearanceForPath(window.location.pathname)
  window.dispatchEvent(new Event(WEB_APPEARANCE_CHANGE_EVENT))

  const { supabase } = await import("@/lib/supabaseClient")
  const { data } = await supabase.auth.getUser()
  const userId = data.user?.id
  if (!userId) {
    return { ok: true, message: "Saved on this device." }
  }
  const result = await saveWebAppearancePreferencesForUser(userId, prefs)
  if (!result.ok) {
    return {
      ok: true,
      message: `Saved locally. Cloud sync failed: ${result.message}`,
    }
  }
  return { ok: true, message: "Saved to your account." }
}