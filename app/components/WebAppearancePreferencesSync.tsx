"use client"

import { useEffect, useRef } from "react"
import {
  WEB_APPEARANCE_CHANGE_EVENT,
  applyWebAppearanceForPath,
  readWebAppearancePreferences,
  writeWebAppearancePreferencesLocal,
} from "@/lib/webAppearance"
import { getWebAppearanceLocalWriteGeneration } from "@/lib/webAppearance/preferences.ts"
import { fetchWebAppearancePreferencesForUser } from "@/lib/webAppearance/supabaseSync.ts"
import { supabase } from "@/lib/supabaseClient"

/** Merges cloud web appearance preferences after sign-in (web-only column). */
export default function WebAppearancePreferencesSync() {
  const syncedFor = useRef<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function sync() {
      const { data } = await supabase.auth.getSession()
      const userId = data.session?.user?.id
      if (!userId || cancelled) return
      if (syncedFor.current === userId) return
      syncedFor.current = userId

      const writeGenerationAtFetch = getWebAppearanceLocalWriteGeneration()
      const remote = await fetchWebAppearancePreferencesForUser(userId)
      if (!remote || cancelled) return
      if (getWebAppearanceLocalWriteGeneration() !== writeGenerationAtFetch) return

      const local = readWebAppearancePreferences()
      const merged = remote
      if (JSON.stringify(local) !== JSON.stringify(remote)) {
        writeWebAppearancePreferencesLocal(merged)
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