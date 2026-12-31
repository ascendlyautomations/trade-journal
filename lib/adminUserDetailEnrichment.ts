import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/database.types"
import { loadTraxProEntitlementSnapshot, type TraxProEntitlementSnapshot } from "@/lib/traxProEntitlement"

export type AdminUserDetailEnrichment = {
  referredBy: string | null
  referredByLabel: string | null
  profileReferralCode: string | null
  affiliateProgramCode: string | null
  lastProductActiveAt: string | null
  entitlement: TraxProEntitlementSnapshot | null
  entitlementLoadError: string | null
}

export async function fetchAdminUserDetailEnrichment(
  supabase: SupabaseClient<Database>,
  userId: string,
  profileReferralCodeFromDirectory: string
): Promise<AdminUserDetailEnrichment> {
  const [profileRes, affiliateRes, entitlementRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("referred_by, last_product_active_at, referral_code")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("affiliates")
      .select("code, is_active")
      .eq("user_id", userId)
      .maybeSingle(),
    loadTraxProEntitlementSnapshot(supabase, userId),
  ])

  const referredBy =
    profileRes.data?.referred_by != null ? String(profileRes.data.referred_by) : null
  let referredByLabel: string | null = referredBy
  if (referredBy && referredBy.length > 0) {
    const { data: refProfile } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", referredBy)
      .maybeSingle()
    const uname = refProfile?.username?.trim()
    referredByLabel = uname ? `@${uname} (${referredBy})` : referredBy
  }

  const profileReferralCode =
    profileRes.data?.referral_code?.trim() ||
    profileReferralCodeFromDirectory.trim() ||
    null

  return {
    referredBy,
    referredByLabel,
    profileReferralCode,
    affiliateProgramCode: affiliateRes.data?.code?.trim() || null,
    lastProductActiveAt:
      profileRes.data?.last_product_active_at != null
        ? String(profileRes.data.last_product_active_at)
        : null,
    entitlement: entitlementRes.ok ? entitlementRes.snapshot : null,
    entitlementLoadError: entitlementRes.ok ? null : entitlementRes.reason,
  }
}