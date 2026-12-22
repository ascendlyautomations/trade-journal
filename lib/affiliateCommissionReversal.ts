/**
 * Stripe refund / dispute commission clawbacks (ledger adjustments).
 * Policy: proportional clawback vs original invoice commission basis; idempotent per Stripe event id.
 */

export function computeAffiliateCommissionClawback(input: {
  originalCommission: number
  originalTransactionAmountMajor: number | null | undefined
  refundAmountMajor: number
}): number {
  const commission = Number(input.originalCommission)
  const basis = Number(input.originalTransactionAmountMajor)
  const refund = Math.max(0, Number(input.refundAmountMajor))
  if (!Number.isFinite(commission) || commission <= 0) return 0
  if (!Number.isFinite(basis) || basis <= 0) return 0
  if (!Number.isFinite(refund) || refund <= 0) return 0
  const ratio = Math.min(1, refund / basis)
  return Math.round(commission * ratio * 100) / 100
}

export function majorUnitsFromStripeCents(cents: number | null | undefined): number {
  const n = Number(cents)
  if (!Number.isFinite(n)) return 0
  return Math.round((n / 100) * 100) / 100
}