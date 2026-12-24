import {
  WEB_APPEARANCE_CHANGE_EVENT,
  applyWebAppearanceForPath,
  writeWebAppearancePreferencesLocal,
} from "@/lib/webAppearance"
import { queueWebAppearancePreferencesCloudSyncAwaitable } from "./cloudPersist.ts"
import type { WebAppearancePreferencesV1 } from "./types.ts"

export async function persistWebAppearancePreferences(
  prefs: WebAppearancePreferencesV1,
): Promise<{ ok: true; message?: string } | { ok: false; message: string }> {
  writeWebAppearancePreferencesLocal(prefs, { userInitiated: true })
  applyWebAppearanceForPath(window.location.pathname)
  window.dispatchEvent(new Event(WEB_APPEARANCE_CHANGE_EVENT))

  const { getCoalescedSupabaseUserId } = await import("@/lib/supabaseAuthCoalesce.ts")
  const userId = await getCoalescedSupabaseUserId()
  if (!userId) {
    return { ok: true, message: "Saved on this device." }
  }
  const result = await queueWebAppearancePreferencesCloudSyncAwaitable(prefs)
  if (!result.ok && result.message !== "not_signed_in") {
    return {
      ok: true,
      message: `Saved locally. Cloud sync failed: ${result.message}`,
    }
  }
  return { ok: true, message: "Saved to your account." }
}