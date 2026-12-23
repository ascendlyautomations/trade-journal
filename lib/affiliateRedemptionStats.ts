import type { SupabaseClient } from "@supabase/supabase-js"

export type AffiliateRedemptionStatsRow = {
  affiliateId: string
  affiliateCode: string | null
  userId: string | null
  stripeRedemptions: number
  appleRedemptions: number
  totalRedemptions: number
  isActive: boolean
}

export type AffiliateOwnRedemptionStats = {
  affiliateCode: string | null
  stripeRedemptions: number
  appleRedemptions: number
  totalRedemptions: number
  appleLastSyncedAt: string | null
}

function num(v: unknown): number {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

export function parseAdminAffiliateRedemptionStats(raw: unknown): AffiliateRedemptionStatsRow[] {
  if (!Array.isArray(raw)) {
    if (raw != null && typeof raw === "string") {
      try {
        return parseAdminAffiliateRedemptionStats(JSON.parse(raw) as unknown)
      } catch {
        return []
      }
    }
    return []
  }
  return raw.map((item) => {
    const o = item as Record<string, unknown>
    return {
      affiliateId: String(o.affiliate_id ?? o.affiliateId ?? ""),
      affiliateCode:
        o.affiliate_code != null
          ? String(o.affiliate_code)
          : o.affiliateCode != null
            ? String(o.affiliateCode)
            : null,
      userId: o.user_id != null ? String(o.user_id) : o.userId != null ? String(o.userId) : null,
      stripeRedemptions: num(o.stripe_redemptions ?? o.stripeRedemptions),
      appleRedemptions: num(o.apple_redemptions ?? o.appleRedemptions),
      totalRedemptions: num(o.total_redemptions ?? o.totalRedemptions),
      isActive: o.is_active !== false && o.isActive !== false,
    }
  })
}

export async function fetchAdminAffiliateRedemptionStats(
  supabase: SupabaseClient
): Promise<{
  rows: AffiliateRedemptionStatsRow[]
  appleLastSyncedAt: string | null
  error: Error | null
}> {
  const [statsRes, syncRes] = await Promise.all([
    supabase.rpc("admin_affiliate_redemption_stats"),
    supabase.rpc("apple_offer_code_last_successful_sync_at"),
  ])
  if (statsRes.error) {
    return { rows: [], appleLastSyncedAt: null, error: new Error(statsRes.error.message) }
  }
  return {
    rows: parseAdminAffiliateRedemptionStats(statsRes.data),
    appleLastSyncedAt: syncRes.data != null ? String(syncRes.data) : null,
    error: syncRes.error ? new Error(syncRes.error.message) : null,
  }
}

export async function fetchAffiliateOwnRedemptionStats(
  supabase: SupabaseClient,
  userId: string
): Promise<{ stats: AffiliateOwnRedemptionStats | null; error: Error | null }> {
  const { data, error } = await supabase.rpc("affiliate_redemption_stats_for_user", {
    p_user_id: userId,
  })
  if (error) {
    return { stats: null, error: new Error(error.message) }
  }
  return { stats: parseAffiliateOwnRedemptionStats(data), error: null }
}

export function parseAffiliateOwnRedemptionStats(raw: unknown): AffiliateOwnRedemptionStats {
  const o =
    raw != null && typeof raw === "object"
      ? (raw as Record<string, unknown>)
      : raw != null && typeof raw === "string"
        ? (() => {
            try {
              return JSON.parse(raw) as Record<string, unknown>
            } catch {
              return {}
            }
          })()
        : {}

  const stripe = num(o.stripe_redemptions ?? o.stripeRedemptions)
  const apple = num(o.apple_redemptions ?? o.appleRedemptions)
  return {
    affiliateCode:
      o.affiliate_code != null
        ? String(o.affiliate_code)
        : o.affiliateCode != null
          ? String(o.affiliateCode)
          : null,
    stripeRedemptions: stripe,
    appleRedemptions: apple,
    totalRedemptions: num(o.total_redemptions ?? o.totalRedemptions) || stripe + apple,
    appleLastSyncedAt:
      o.apple_last_synced_at != null
        ? String(o.apple_last_synced_at)
        : o.appleLastSyncedAt != null
          ? String(o.appleLastSyncedAt)
          : null,
  }
}