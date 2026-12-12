#!/usr/bin/env node
/**
 * Resolve staging Next.js base URL for BFF HTTP regression probes.
 * Requires TRADETRAXS_STAGING_APP_URL or probes http://127.0.0.1:3001 (local + staging Supabase only).
 */
import { STAGING_REF } from "./entitlement-phase1-regression-helpers.mjs"

const PRODUCTION_REF = "fobudrkniacatvilbofw"

export function assertStagingSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
  if (!url.includes(STAGING_REF)) {
    throw new Error(
      `Refusing HTTP probe: NEXT_PUBLIC_SUPABASE_URL must include staging ref ${STAGING_REF}`
    )
  }
  if (url.includes(PRODUCTION_REF)) {
    throw new Error("Refusing HTTP probe: production Supabase URL detected")
  }
}

export async function resolveStagingAppBaseUrl() {
  assertStagingSupabaseEnv()
  const configured = process.env.TRADETRAXS_STAGING_APP_URL?.replace(/\/$/, "")
  if (configured) {
    return configured
  }
  const local = process.env.TRADETRAXS_STAGING_APP_LOCAL_URL?.replace(/\/$/, "") ??
    "http://127.0.0.1:3001"
  try {
    const res = await fetch(`${local}/api/billing/config`, { method: "GET" })
    if (res.ok || res.status === 401 || res.status === 403) {
      return local
    }
  } catch {
    // fall through
  }
  return null
}