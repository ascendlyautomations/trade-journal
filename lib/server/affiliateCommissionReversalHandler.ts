import type { SupabaseClient } from "@supabase/supabase-js"
import {
  computeAffiliateCommissionClawback,
  majorUnitsFromStripeCents,
} from "@/lib/affiliateCommissionReversal"

type ReferralLedgerRow = {
  id: string
  referrer_user_id: string
  referred_user_id: string
  amount_earned: number
  transaction_amount: number | null
  stripe_invoice_id: string | null
}

type AdjustmentsClient = {
  from(table: "referral_commission_adjustments"): {
    select(cols: string): {
      eq(col: string, val: string): {
        maybeSingle(): Promise<{ data: { id: string } | null; error: { code?: string } | null }>
      }
    }
    insert(row: Record<string, unknown>): Promise<{ error: { code?: string; message?: string } | null }>
  }
}

function adjustmentsDb(supabase: SupabaseClient): AdjustmentsClient {
  return supabase as unknown as AdjustmentsClient
}

/**
 * Record a negative commission adjustment for a Stripe refund (idempotent on stripe_event_id).
 * Requires `referral_commission_adjustments` migration applied.
 */
export async function applyAffiliateCommissionReversalForRefund(
  supabase: SupabaseClient,
  input: {
    stripeEventId: string
    stripeInvoiceId: string
    stripeRefundId: string | null
    refundAmountCents: number
    reason: string
  }
): Promise<{ ok: boolean; skipped?: string; clawback?: number }> {
  const eventId = input.stripeEventId.trim()
  const invoiceId = input.stripeInvoiceId.trim()
  if (!eventId || !invoiceId) {
    return { ok: false, skipped: "missing_event_or_invoice" }
  }

  const adj = adjustmentsDb(supabase)

  const { data: existingAdj } = await adj
    .from("referral_commission_adjustments")
    .select("id")
    .eq("stripe_event_id", eventId)
    .maybeSingle()

  if (existingAdj?.id) {
    return { ok: true, skipped: "duplicate_event" }
  }

  const { data: referral, error: refErr } = await supabase
    .from("referrals")
    .select(
      "id, referrer_user_id, referred_user_id, amount_earned, transaction_amount, stripe_invoice_id"
    )
    .eq("stripe_invoice_id", invoiceId)
    .maybeSingle()

  if (refErr || !referral?.id) {
    return { ok: true, skipped: "no_referral_for_invoice" }
  }

  const row = referral as ReferralLedgerRow
  const refundMajor = majorUnitsFromStripeCents(input.refundAmountCents)
  const clawback = computeAffiliateCommissionClawback({
    originalCommission: Number(row.amount_earned),
    originalTransactionAmountMajor: row.transaction_amount,
    refundAmountMajor: refundMajor,
  })

  if (clawback <= 0) {
    return { ok: true, skipped: "zero_clawback" }
  }

  const { error: adjErr } = await adj.from("referral_commission_adjustments").insert({
    referrer_user_id: row.referrer_user_id,
    referred_user_id: row.referred_user_id,
    referral_id: row.id,
    amount: -clawback,
    reason: input.reason,
    stripe_event_id: eventId,
    stripe_invoice_id: invoiceId,
    stripe_refund_id: input.stripeRefundId,
  })

  if (adjErr) {
    if (adjErr.code === "42P01") {
      return { ok: false, skipped: "adjustments_table_missing" }
    }
    console.error("[affiliate reversal] adjustment insert", adjErr)
    return { ok: false, skipped: "adjustment_insert_failed" }
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("referral_earnings")
    .eq("id", row.referrer_user_id)
    .maybeSingle()

  const previous = Number(profile?.referral_earnings ?? 0)
  const next = Math.max(0, Math.round((previous - clawback) * 100) / 100)

  const { error: earnErr } = await supabase
    .from("profiles")
    .update({ referral_earnings: next })
    .eq("id", row.referrer_user_id)

  if (earnErr) {
    console.error("[affiliate reversal] referral_earnings update", earnErr)
    return { ok: false, skipped: "earnings_update_failed", clawback }
  }

  return { ok: true, clawback }
}