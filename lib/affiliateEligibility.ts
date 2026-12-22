import type { SupabaseClient } from "@supabase/supabase-js"
import type { AffiliateApplicationRow } from "@/lib/affiliateApplication"
import { normalizeAffiliateCode } from "@/lib/affiliateStripeDiscount"

export type AffiliateMembershipRow = {
  id: string
  user_id: string
  code: string
  is_active: boolean | null
}

/** Legacy rows may have null is_active — treat as active unless explicitly false. */
export function isAffiliateMembershipActive(
  row: Pick<AffiliateMembershipRow, "is_active"> | null | undefined
): boolean {
  if (!row) return false
  return row.is_active !== false
}

export type AffiliateDashboardPhase =
  | "never_applied"
  | "pending"
  | "rejected"
  | "approved_processing"
  | "approved_active"
  | "approved_suspended"

export function resolveAffiliateDashboardPhase(input: {
  application: AffiliateApplicationRow | null
  affiliate: AffiliateMembershipRow | null
}): AffiliateDashboardPhase {
  if (input.affiliate?.id && input.affiliate.user_id) {
    return isAffiliateMembershipActive(input.affiliate)
      ? "approved_active"
      : "approved_suspended"
  }
  const status = input.application?.status
  if (status === "pending") return "pending"
  if (status === "rejected") return "rejected"
  if (status === "approved") return "approved_processing"
  return "never_applied"
}

export function isApprovedAffiliatePhase(
  phase: AffiliateDashboardPhase
): phase is "approved_active" | "approved_suspended" {
  return phase === "approved_active" || phase === "approved_suspended"
}

/**
 * Resolve commission-eligible affiliate by public referral code (referred_by / checkout).
 * Authoritative source: `affiliates`, not `profiles.referral_code`.
 */
export async function resolveApprovedAffiliateByCode(
  supabase: SupabaseClient,
  rawCode: string | null | undefined
): Promise<AffiliateMembershipRow | null> {
  const code = normalizeAffiliateCode(rawCode)
  if (!code) return null

  const { data, error } = await supabase
    .from("affiliates")
    .select("id, user_id, code, is_active")
    .ilike("code", code)
    .maybeSingle()

  if (error || !data?.user_id || !data?.code) return null
  if (!isAffiliateMembershipActive(data)) return null

  return {
    id: String(data.id),
    user_id: String(data.user_id),
    code: normalizeAffiliateCode(String(data.code)) ?? String(data.code),
    is_active: data.is_active ?? null,
  }
}

export async function fetchAffiliateMembershipForUser(
  supabase: SupabaseClient,
  userId: string
): Promise<AffiliateMembershipRow | null> {
  const { data, error } = await supabase
    .from("affiliates")
    .select("id, user_id, code, is_active")
    .eq("user_id", userId)
    .maybeSingle()

  if (error || !data?.user_id || !data?.code) return null

  return {
    id: String(data.id),
    user_id: String(data.user_id),
    code: normalizeAffiliateCode(String(data.code)) ?? String(data.code),
    is_active: data.is_active ?? null,
  }
}