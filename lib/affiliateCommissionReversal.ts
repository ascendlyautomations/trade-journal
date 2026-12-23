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

/** Sum of commission already reversed via adjustments (positive major units). */
export function sumReversedCommissionMajor(
  adjustmentAmounts: readonly number[]
): number {
  let reversed = 0
  for (const raw of adjustmentAmounts) {
    const n = Number(raw)
    if (!Number.isFinite(n) || n >= 0) continue
    reversed += -n
  }
  return Math.round(reversed * 100) / 100
}

/** Sum of commission restored via positive adjustments (major units). */
export function sumRestoredCommissionMajor(
  adjustmentAmounts: readonly number[]
): number {
  let restored = 0
  for (const raw of adjustmentAmounts) {
    const n = Number(raw)
    if (!Number.isFinite(n) || n <= 0) continue
    restored += n
  }
  return Math.round(restored * 100) / 100
}

/**
 * Clawback delta for a cumulative refund/dispute amount (Stripe sends cumulative on charge.refunded).
 */
export function computeIncrementalCommissionClawback(input: {
  originalCommission: number
  originalTransactionAmountMajor: number | null | undefined
  cumulativeReversalBasisMajor: number
  alreadyReversedMajor: number
}): number {
  const commission = Number(input.originalCommission)
  if (!Number.isFinite(commission) || commission <= 0) return 0

  const targetTotal = computeAffiliateCommissionClawback({
    originalCommission: commission,
    originalTransactionAmountMajor: input.originalTransactionAmountMajor,
    refundAmountMajor: input.cumulativeReversalBasisMajor,
  })
  const already = Math.max(0, Number(input.alreadyReversedMajor) || 0)
  const incremental = Math.round((targetTotal - already) * 100) / 100
  if (incremental <= 0) return 0

  const remaining = Math.max(0, Math.round((commission - already) * 100) / 100)
  return Math.min(incremental, remaining)
}

/**
 * Restoration delta when a dispute is won (proportional to reinstated funds, capped by net reversed).
 */
export function computeIncrementalCommissionRestoration(input: {
  originalCommission: number
  originalTransactionAmountMajor: number | null | undefined
  reinstatedAmountMajor: number
  alreadyReversedMajor: number
  alreadyRestoredMajor: number
}): number {
  const commission = Number(input.originalCommission)
  if (!Number.isFinite(commission) || commission <= 0) return 0

  const targetRestore = computeAffiliateCommissionClawback({
    originalCommission: commission,
    originalTransactionAmountMajor: input.originalTransactionAmountMajor,
    refundAmountMajor: input.reinstatedAmountMajor,
  })
  const alreadyReversed = Math.max(0, Number(input.alreadyReversedMajor) || 0)
  const alreadyRestored = Math.max(0, Number(input.alreadyRestoredMajor) || 0)
  const restorableCap = Math.max(
    0,
    Math.round((alreadyReversed - alreadyRestored) * 100) / 100
  )
  if (restorableCap <= 0) return 0

  const incremental = Math.round((targetRestore - alreadyRestored) * 100) / 100
  if (incremental <= 0) return 0

  return Math.min(incremental, restorableCap)
}