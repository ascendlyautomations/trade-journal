import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/database.types"
import {
  computeIncrementalCommissionClawback,
  computeIncrementalCommissionRestoration,
  majorUnitsFromStripeCents,
  sumRestoredCommissionMajor,
  sumReversedCommissionMajor,
} from "@/lib/affiliateCommissionReversal"

export type CommissionAdjustmentKind =
  | "refund"
  | "dispute_withdrawal"
  | "dispute_reinstatement"

type ReferralLedgerRow = {
  id: string
  referrer_user_id: string
  referred_user_id: string
  amount_earned: number
  transaction_amount: number | null
  stripe_invoice_id: string | null
}

type AdjustmentRpcResult = {
  ok?: boolean
  skipped?: string
  amount?: number
}

function parseAdjustmentRpcResult(raw: unknown): AdjustmentRpcResult | null {
  if (raw == null) return null
  if (typeof raw === "string") {
    try {
      return parseAdjustmentRpcResult(JSON.parse(raw) as unknown)
    } catch {
      return null
    }
  }
  if (typeof raw !== "object") return null
  const o = raw as Record<string, unknown>
  return {
    ok: o.ok === true,
    skipped: o.skipped != null ? String(o.skipped) : undefined,
    amount: o.amount != null ? Number(o.amount) : undefined,
  }
}

async function fetchAdjustmentAmountsForReferral(
  supabase: SupabaseClient<Database>,
  referralId: string
): Promise<number[]> {
  const { data, error } = await supabase
    .from("referral_commission_adjustments")
    .select("amount")
    .eq("referral_id", referralId)

  if (error) {
    if (error.code === "42P01") return []
    console.error("[affiliate adjustment] list amounts", error)
    return []
  }
  return (data ?? []).map((r) => Number(r.amount))
}

async function applyAffiliateCommissionAdjustment(
  supabase: SupabaseClient<Database>,
  input: {
    kind: CommissionAdjustmentKind
    stripeEventId: string
    stripeInvoiceId: string
    stripeChargeId?: string | null
    stripeDisputeId?: string | null
    stripeRefundId?: string | null
    signedAmountMajor: number
    reason: string
    referral: ReferralLedgerRow
  }
): Promise<{ ok: boolean; skipped?: string; amount?: number }> {
  const eventId = input.stripeEventId.trim()
  const invoiceId = input.stripeInvoiceId.trim()
  const amount = Math.round(Number(input.signedAmountMajor) * 100) / 100
  if (!eventId || !invoiceId) {
    return { ok: false, skipped: "missing_event_or_invoice" }
  }
  if (!Number.isFinite(amount) || amount === 0) {
    return { ok: true, skipped: "zero_adjustment" }
  }

  const row = input.referral

  const { data, error } = await supabase.rpc("apply_referral_commission_adjustment", {
    p_stripe_event_id: eventId,
    p_referrer_user_id: row.referrer_user_id,
    p_referred_user_id: row.referred_user_id,
    p_referral_id: row.id,
    p_amount: amount,
    p_adjustment_kind: input.kind,
    p_reason: input.reason,
    p_stripe_invoice_id: invoiceId,
    p_stripe_refund_id: input.stripeRefundId ?? undefined,
    p_stripe_charge_id: input.stripeChargeId ?? undefined,
    p_stripe_dispute_id: input.stripeDisputeId ?? undefined,
  })

  if (error) {
    if (error.code === "42883" || error.message.includes("apply_referral_commission_adjustment")) {
      return { ok: false, skipped: "adjustments_rpc_missing" }
    }
    if (error.code === "42P01") {
      return { ok: false, skipped: "adjustments_table_missing" }
    }
    console.error("[affiliate adjustment] rpc", error)
    return { ok: false, skipped: "adjustment_rpc_failed" }
  }

  const parsed = parseAdjustmentRpcResult(data)
  if (!parsed) {
    return { ok: false, skipped: "adjustment_rpc_invalid_response" }
  }
  if (parsed.skipped) {
    return { ok: true, skipped: parsed.skipped, amount: parsed.amount }
  }
  if (parsed.ok === false) {
    return { ok: false, skipped: "adjustment_rejected" }
  }
  return { ok: true, amount: parsed.amount ?? amount }
}

async function loadReferralForInvoice(
  supabase: SupabaseClient<Database>,
  invoiceId: string
): Promise<ReferralLedgerRow | null> {
  const { data: referral, error: refErr } = await supabase
    .from("referrals")
    .select(
      "id, referrer_user_id, referred_user_id, amount_earned, transaction_amount, stripe_invoice_id"
    )
    .eq("stripe_invoice_id", invoiceId)
    .maybeSingle()

  if (refErr || !referral?.id) return null
  return referral as ReferralLedgerRow
}

/**
 * Record a negative commission adjustment for a Stripe refund (idempotent on stripe_event_id).
 */
export async function applyAffiliateCommissionReversalForRefund(
  supabase: SupabaseClient<Database>,
  input: {
    stripeEventId: string
    stripeInvoiceId: string
    stripeChargeId?: string | null
    stripeRefundId: string | null
    refundAmountCents: number
    reason: string
  }
): Promise<{ ok: boolean; skipped?: string; clawback?: number }> {
  const invoiceId = input.stripeInvoiceId.trim()
  if (!invoiceId) {
    return { ok: false, skipped: "missing_event_or_invoice" }
  }

  const row = await loadReferralForInvoice(supabase, invoiceId)
  if (!row) {
    return { ok: true, skipped: "no_referral_for_invoice" }
  }

  const amounts = await fetchAdjustmentAmountsForReferral(supabase, row.id)
  const alreadyReversed = sumReversedCommissionMajor(amounts)
  const cumulativeRefundMajor = majorUnitsFromStripeCents(input.refundAmountCents)
  const clawback = computeIncrementalCommissionClawback({
    originalCommission: Number(row.amount_earned),
    originalTransactionAmountMajor: row.transaction_amount,
    cumulativeReversalBasisMajor: cumulativeRefundMajor,
    alreadyReversedMajor: alreadyReversed,
  })

  if (clawback <= 0) {
    return { ok: true, skipped: "zero_clawback" }
  }

  const result = await applyAffiliateCommissionAdjustment(supabase, {
    kind: "refund",
    stripeEventId: input.stripeEventId,
    stripeInvoiceId: invoiceId,
    stripeChargeId: input.stripeChargeId,
    stripeRefundId: input.stripeRefundId,
    signedAmountMajor: -clawback,
    reason: input.reason,
    referral: row,
  })

  return {
    ok: result.ok,
    skipped: result.skipped,
    clawback: result.amount != null ? Math.abs(result.amount) : clawback,
  }
}

export async function applyAffiliateCommissionReversalForDisputeWithdrawal(
  supabase: SupabaseClient<Database>,
  input: {
    stripeEventId: string
    stripeInvoiceId: string
    stripeChargeId: string
    stripeDisputeId: string
    disputeAmountCents: number
    reason: string
  }
): Promise<{ ok: boolean; skipped?: string; clawback?: number }> {
  const invoiceId = input.stripeInvoiceId.trim()
  if (!invoiceId) {
    return { ok: false, skipped: "missing_event_or_invoice" }
  }

  const row = await loadReferralForInvoice(supabase, invoiceId)
  if (!row) {
    return { ok: true, skipped: "no_referral_for_invoice" }
  }

  const amounts = await fetchAdjustmentAmountsForReferral(supabase, row.id)
  const alreadyReversed = sumReversedCommissionMajor(amounts)
  const disputeMajor = majorUnitsFromStripeCents(input.disputeAmountCents)
  const clawback = computeIncrementalCommissionClawback({
    originalCommission: Number(row.amount_earned),
    originalTransactionAmountMajor: row.transaction_amount,
    cumulativeReversalBasisMajor: disputeMajor,
    alreadyReversedMajor: alreadyReversed,
  })

  if (clawback <= 0) {
    return { ok: true, skipped: "zero_clawback" }
  }

  const result = await applyAffiliateCommissionAdjustment(supabase, {
    kind: "dispute_withdrawal",
    stripeEventId: input.stripeEventId,
    stripeInvoiceId: invoiceId,
    stripeChargeId: input.stripeChargeId,
    stripeDisputeId: input.stripeDisputeId,
    signedAmountMajor: -clawback,
    reason: input.reason,
    referral: row,
  })

  return {
    ok: result.ok,
    skipped: result.skipped,
    clawback: result.amount != null ? Math.abs(result.amount) : clawback,
  }
}

export async function applyAffiliateCommissionRestorationForDispute(
  supabase: SupabaseClient<Database>,
  input: {
    stripeEventId: string
    stripeInvoiceId: string
    stripeChargeId: string
    stripeDisputeId: string
    reinstatedAmountCents: number
    reason: string
  }
): Promise<{ ok: boolean; skipped?: string; restored?: number }> {
  const invoiceId = input.stripeInvoiceId.trim()
  if (!invoiceId) {
    return { ok: false, skipped: "missing_event_or_invoice" }
  }

  const row = await loadReferralForInvoice(supabase, invoiceId)
  if (!row) {
    return { ok: true, skipped: "no_referral_for_invoice" }
  }

  const amounts = await fetchAdjustmentAmountsForReferral(supabase, row.id)
  const alreadyReversed = sumReversedCommissionMajor(amounts)
  const alreadyRestored = sumRestoredCommissionMajor(amounts)
  const reinstatedMajor = majorUnitsFromStripeCents(input.reinstatedAmountCents)
  const restored = computeIncrementalCommissionRestoration({
    originalCommission: Number(row.amount_earned),
    originalTransactionAmountMajor: row.transaction_amount,
    reinstatedAmountMajor: reinstatedMajor,
    alreadyReversedMajor: alreadyReversed,
    alreadyRestoredMajor: alreadyRestored,
  })

  if (restored <= 0) {
    return { ok: true, skipped: "zero_restoration" }
  }

  const result = await applyAffiliateCommissionAdjustment(supabase, {
    kind: "dispute_reinstatement",
    stripeEventId: input.stripeEventId,
    stripeInvoiceId: invoiceId,
    stripeChargeId: input.stripeChargeId,
    stripeDisputeId: input.stripeDisputeId,
    signedAmountMajor: restored,
    reason: input.reason,
    referral: row,
  })

  return { ok: result.ok, skipped: result.skipped, restored: result.amount ?? restored }
}