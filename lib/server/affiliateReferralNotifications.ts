import type { SupabaseClient } from "@supabase/supabase-js"
import { notify } from "@/lib/server/notifications/NotificationService"

export type AffiliateNotificationContent = {
  title: string
  body: string
  href: string
}

export async function resolveAffiliateUserIdFromCode(
  admin: SupabaseClient,
  referralCode: string
): Promise<string | null> {
  const code = referralCode.trim().toUpperCase()
  if (!code) return null

  const { data: affiliateRow } = await admin
    .from("affiliates")
    .select("user_id, is_active")
    .ilike("code", code)
    .maybeSingle()

  if (!affiliateRow?.user_id || affiliateRow.is_active === false) {
    return null
  }

  return String(affiliateRow.user_id)
}

/** One notification per affiliate + referred user pair (deduped by unique index). */
export async function createAffiliateReferralNotification(
  _admin: SupabaseClient,
  params: { affiliateUserId: string; referredUserId: string }
): Promise<void> {
  await notify({
    type: "affiliate_referral",
    affiliateUserId: params.affiliateUserId,
    referredUserId: params.referredUserId,
  })
}

/** One commission notification per affiliate + referred user pair (first paid invoice only). */
/** One in-app (+ optional push) alert when an affiliate application is approved. */
export async function createAffiliateApplicationApprovedNotification(
  _admin: SupabaseClient,
  params: {
    affiliateUserId: string
    applicationId: string
    affiliateCode: string
    adminUserId: string
  }
): Promise<void> {
  await notify({
    type: "affiliate_application_approved",
    affiliateUserId: params.affiliateUserId,
    applicationId: params.applicationId,
    affiliateCode: params.affiliateCode,
    adminUserId: params.adminUserId,
  })
}

export async function createAffiliateCommissionNotification(
  _admin: SupabaseClient,
  params: {
    affiliateUserId: string
    referredUserId: string
    commissionAmount: number
  }
): Promise<void> {
  await notify({
    type: "affiliate_commission_earned",
    affiliateUserId: params.affiliateUserId,
    referredUserId: params.referredUserId,
    commissionAmount: params.commissionAmount,
  })
}
