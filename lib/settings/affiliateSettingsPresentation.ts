import { recordedAffiliateEarnings } from "../affiliateEarnings.ts"

/** Journal withdrawal ledger — not affiliate payouts (IMP-13A / IMP-13B). */
export const JOURNAL_WITHDRAWAL_ROUTE = "/withdrawals"

/** Affiliate payout experience route — preserve for Settings links. */
export const AFFILIATE_PAYOUT_ROUTE = "/payouts"

export function formatAffiliateEarningsDisplay(referralEarnings: unknown): string {
  const value = recordedAffiliateEarnings(referralEarnings)
  return `$${value.toFixed(2)}`
}

/**
 * Referral link format used in Settings (unchanged contract).
 * @param origin — `window.location.origin`
 */
export function buildAffiliateReferralLink(
  origin: string,
  referralCode: string
): string {
  const code = referralCode.trim()
  if (!code || !origin) return ""
  return `${origin}?ref=${code}`
}