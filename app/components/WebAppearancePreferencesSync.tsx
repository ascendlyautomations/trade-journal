"use client"

import { useEffect, useRef } from "react"
import {
  WEB_APPEARANCE_CHANGE_EVENT,
  applyWebAppearanceForPath,
  readWebAppearancePreferences,
  writeWebAppearancePreferencesLocal,
} from "@/lib/webAppearance"
import { getWebAppearanceLocalWriteGeneration } from "@/lib/webAppearance/preferences.ts"
import { resolveAppearanceAuthSync } from "@/lib/webAppearance/authSyncMerge.ts"
import { queueWebAppearancePreferencesCloudSyncAwaitable } from "@/lib/webAppearance/cloudPersist.ts"
import {
  acknowledgeWebAppearanceCloudCaughtUp,
  hasPendingWebAppearanceCloudSync,
} from "@/lib/webAppearance/syncLedger.ts"
import { fetchWebAppearancePreferencesForUser } from "@/lib/webAppearance/supabaseSync.ts"
import { getCoalescedSupabaseSession } from "@/lib/supabaseAuthCoalesce.ts"
import { supabase } from "@/lib/supabaseClient"

/** Merges cloud web appearance preferences after sign-in (web-only column). */
export default function WebAppearancePreferencesSync() {
  const syncedFor = useRef<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function sync() {
      const session = await getCoalescedSupabaseSession()
      const userId = session?.user?.id
      if (!userId || cancelled) return
      if (syncedFor.current === userId) return
      syncedFor.current = userId

      const writeGenerationAtFetch = getWebAppearanceLocalWriteGeneration()
      const remote = await fetchWebAppearancePreferencesForUser(userId)
      if (!remote || cancelled) return
      if (getWebAppearanceLocalWriteGeneration() !== writeGenerationAtFetch) return

      const local = readWebAppearancePreferences()
      const decision = resolveAppearanceAuthSync(local, remote, {
        pendingLocalCloudSync: hasPendingWebAppearanceCloudSync(userId),
      })
      if (decision.action === "noop") {
        acknowledgeWebAppearanceCloudCaughtUp(userId)
        return
      }
      if (decision.action === "push_local") {
        await queueWebAppearancePreferencesCloudSyncAwaitable(decision.prefs)
        return
      }
      if (decision.action === "apply_remote") {
        writeWebAppearancePreferencesLocal(decision.prefs)
        acknowledgeWebAppearanceCloudCaughtUp(userId)
        applyWebAppearanceForPath(window.location.pathname)
        window.dispatchEvent(new Event(WEB_APPEARANCE_CHANGE_EVENT))
      }
    }

    void sync()
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user?.id) {
        syncedFor.current = null
        void sync()
      }
    })
    return () => {
      cancelled = true
      sub.subscription.unsubscribe()
    }
  }, [])

  return null
}