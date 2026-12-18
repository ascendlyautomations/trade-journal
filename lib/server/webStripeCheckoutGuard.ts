import type { SupabaseClient } from "@supabase/supabase-js"
import { loadMonetizationConfigSnapshot } from "@/lib/server/monetizationConfig"
import {
  resolveWebCheckoutAllowedFromSnapshot,
  type WebStripeCheckoutGuardResult,
} from "@/lib/webStripeCheckoutGuard"

export type { WebStripeCheckoutGuardResult }

export async function assertWebStripeCheckoutAllowed(
  supabase: SupabaseClient,
  userId: string
): Promise<WebStripeCheckoutGuardResult> {
  const snapshot = await loadMonetizationConfigSnapshot(supabase, userId)
  return resolveWebCheckoutAllowedFromSnapshot(snapshot)
}