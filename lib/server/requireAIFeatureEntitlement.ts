import { NextResponse } from "next/server"
import { supabaseServiceRole } from "@/app/api/_lib/getRouteUser"
import { resolveEntitlementEnforcementMode } from "@/lib/server/monetizationConfig"
import {
  requireProEntitlement,
  type ProEntitlementCheck,
} from "@/lib/server/requireProEntitlement"
import {
  loadTraxProEntitlementSnapshot,
  minimalEntitlementProfile,
} from "@/lib/traxProEntitlement"

/**
 * Central gate for OpenAI-backed BFF routes.
 *
 * Follows `entitlement_enforcement_enabled`. When enforcement is disabled in
 * settings, authenticated users pass. When settings are unavailable, returns
 * 503 (fail closed). When enforcement is on, TraxPro is required.
 */
export async function requireAIFeatureEntitlement(
  userId: string,
  options?: {
    error?: string
    reply?: string
  }
): Promise<ProEntitlementCheck> {
  const enforcementMode = await resolveEntitlementEnforcementMode(
    supabaseServiceRole
  )
  if (enforcementMode === "unavailable") {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "Could not verify subscription",
          reply:
            "We couldn't verify your TraxsPro subscription right now. Please try again in a moment.",
          code: "monetization_config_unavailable",
        },
        { status: 503 }
      ),
    }
  }
  if (enforcementMode === "disabled") {
    const loaded = await loadTraxProEntitlementSnapshot(
      supabaseServiceRole,
      userId
    )
    const profile =
      loaded.ok && loaded.snapshot.profile
        ? loaded.snapshot.profile
        : minimalEntitlementProfile()
    return { ok: true, profile }
  }
  return requireProEntitlement(userId, options)
}