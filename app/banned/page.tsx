"use client"

import "../utilityDesktopTheme.css"
import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { supabase } from "../../lib/supabaseClient"
import { useUserProfile } from "../../lib/useUserProfile"
import {
  AUTH_FLOW_CARD_CLASS,
  AUTH_FLOW_CARD_NESTED_CLASS,
  AUTH_FLOW_PAGE_CENTER_CLASS,
  AUTH_FLOW_PAGE_SHELL_CLASS,
} from "@/lib/authenticatedFlowPageShell"
import {
  AUTH_UTILITY_BODY_CLASS,
  AUTH_UTILITY_EMPHASIS_CLASS,
  AUTH_UTILITY_GHOST_BUTTON_CLASS,
  AUTH_UTILITY_MUTED_TEXT_CLASS,
  AUTH_UTILITY_NEGATIVE_CLASS,
} from "@/lib/authenticatedUtilityPageShell"

export default function BannedPage() {
  const router = useRouter()
  const { user, profile, loading } = useUserProfile()

  useEffect(() => {
    if (loading) return
    if (!user) {
      router.replace("/login")
    }
  }, [loading, user, router])

  if (loading || !user) {
    return (
      <div className={`tt-phase4-dark ${AUTH_FLOW_PAGE_SHELL_CLASS} ${AUTH_FLOW_PAGE_CENTER_CLASS}`}>
        <p className={AUTH_UTILITY_MUTED_TEXT_CLASS}>Loading…</p>
      </div>
    )
  }

  const reason = profile?.banned_reason ? String(profile.banned_reason) : null

  return (
    <div className={`tt-phase4-dark ${AUTH_FLOW_PAGE_SHELL_CLASS} ${AUTH_FLOW_PAGE_CENTER_CLASS}`}>
      <div
        className={`${AUTH_FLOW_CARD_CLASS} border-[color:var(--tt-negative)]/30 bg-[color-mix(in_srgb,var(--tt-negative)_12%,var(--tt-surface))]`}
      >
        <h1 className={`text-2xl font-semibold ${AUTH_UTILITY_NEGATIVE_CLASS}`}>
          Account restricted
        </h1>
        <p className={`mt-3 ${AUTH_UTILITY_BODY_CLASS}`}>
          This TradeTraxs account has been suspended. If you believe this is a mistake, contact
          support.
        </p>
        {reason ? (
          <p className={`mt-4 ${AUTH_FLOW_CARD_NESTED_CLASS}`}>
            <span className={AUTH_UTILITY_EMPHASIS_CLASS}>Reason: </span>
            {reason}
          </p>
        ) : null}
        <button
          type="button"
          className={`mt-8 w-full ${AUTH_UTILITY_GHOST_BUTTON_CLASS} py-3 font-semibold`}
          onClick={async () => {
            await supabase.auth.signOut()
            router.push("/login")
          }}
        >
          Sign out
        </button>
      </div>
    </div>
  )
}