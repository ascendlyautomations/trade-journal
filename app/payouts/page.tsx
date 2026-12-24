"use client"

import "../utilityDesktopTheme.css"
import Link from "next/link"
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import AffiliatePayoutSetupCard from "@/app/components/AffiliatePayoutSetupCard"
import AffiliatePayoutRequestModal from "@/app/components/AffiliatePayoutRequestModal"
import {
  isAffiliatePayoutSetupComplete,
  type AffiliateConnectRow,
} from "@/lib/affiliateStripeConnect"
import { ensureAffiliateConnectLoaded } from "@/lib/affiliateDataRepository"
import { syncAffiliateConnectStatus } from "@/lib/affiliateConnectSyncClient"
import { COMMISSION_RATE } from "@/lib/affiliateEarnings"
import {
  fetchAffiliatePayoutBalance,
  type AffiliatePayoutBalance,
} from "@/lib/affiliatePayoutBalance"
import {
  fetchMyAffiliatePayoutRequests,
  insertAffiliatePayoutRequest,
  type AffiliatePayoutRequestRow,
  type AffiliatePayoutStatus,
} from "@/lib/affiliatePayoutRequests"
import { supabase } from "@/lib/supabaseClient"
import { AFFILIATE_PRIMARY_BUTTON_CLASS } from "@/lib/affiliateUi"
import { devLog } from "@/lib/devLog"
import { SkeletonPayoutsPage } from "@/app/components/ui/skeletons"
import { useUserProfile } from "@/lib/useUserProfile"
import { toUserFacingErrorMessage } from "@/lib/userFacingError"
import { submissionPageShell } from "@/lib/submissionFormStyles"
import {
  AUTH_UTILITY_CARD_NESTED_CLASS,
  AUTH_UTILITY_GHOST_BUTTON_CLASS,
  AUTH_UTILITY_MUTED_TEXT_CLASS,
  AUTH_UTILITY_SECTION_LABEL_CLASS,
  AUTH_UTILITY_TITLE_CLASS,
  AUTH_UTILITY_LINK_UNDERLINE_CLASS,
  AUTH_UTILITY_EMPHASIS_CLASS,
  AUTH_UTILITY_POSITIVE_CLASS,
  AUTH_UTILITY_BODY_CLASS,
  authUtilityPresentationRootProps,
} from "@/lib/authenticatedUtilityPageShell"

function formatMoney(n: number): string {
  return n.toFixed(2)
}

function formatTs(iso: string | null | undefined): string {
  if (!iso) return "—"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleString()
}

function statusBadgeClasses(status: AffiliatePayoutStatus): string {
  switch (status) {
    case "pending":
      return "border-amber-500/40 bg-amber-500/15 text-amber-100"
    case "approved":
      return "border-blue-500/40 bg-blue-500/15 text-blue-100"
    case "paid":
      return "border-emerald-500/40 bg-emerald-500/15 text-emerald-100"
    case "rejected":
      return "border-red-500/40 bg-red-500/15 text-red-100"
    default:
      return "border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] text-[color:var(--tt-text-secondary)]"
  }
}

function PayoutRequestCard({ row }: { row: AffiliatePayoutRequestRow }) {
  return (
    <div className={`${AUTH_UTILITY_CARD_NESTED_CLASS} px-4 py-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-lg font-semibold tabular-nums text-[color:var(--tt-text)]">
          ${formatMoney(row.amount)}
        </span>
        <span
          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium uppercase tracking-wide ${statusBadgeClasses(row.status)}`}
        >
          {row.status}
        </span>
      </div>
      <dl className={`mt-2 grid gap-1 text-xs sm:grid-cols-2 ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
        <div>
          <dt className="inline">Requested </dt>
          <dd className={`inline ${AUTH_UTILITY_EMPHASIS_CLASS}`}>{formatTs(row.requested_at)}</dd>
        </div>
        <div>
          <dt className="inline">Paid </dt>
          <dd className={`inline ${AUTH_UTILITY_EMPHASIS_CLASS}`}>{formatTs(row.paid_at)}</dd>
        </div>
      </dl>
      {row.status === "rejected" && row.admin_notes?.trim() ? (
        <p className={`mt-2 border-t border-[color:var(--tt-border)] pt-2 text-xs ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
          <span>Note: </span>
          {row.admin_notes.trim()}
        </p>
      ) : null}
    </div>
  )
}

export default function AffiliatePayoutsPage() {
  const router = useRouter()
  const { user, profile: contextProfile } = useUserProfile()
  const [loading, setLoading] = useState(true)
  const [referralCode, setReferralCode] = useState<string | null>(null)
  const [payoutBalance, setPayoutBalance] = useState<AffiliatePayoutBalance | null>(null)
  const [balanceRpcError, setBalanceRpcError] = useState<string | null>(null)
  const [affiliateRowId, setAffiliateRowId] = useState<string | null>(null)
  const [affiliateConnectRow, setAffiliateConnectRow] = useState<AffiliateConnectRow | null>(null)
  const [payoutRows, setPayoutRows] = useState<AffiliatePayoutRequestRow[]>([])
  const [modalOpen, setModalOpen] = useState(false)
  const [successBanner, setSuccessBanner] = useState<string | null>(null)
  const [returnFromStripeSetup, setReturnFromStripeSetup] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)

    if (!user) {
      setLoading(false)
      router.push("/login")
      return
    }

    const [balRes, connectRowInitial, payoutsRes] = await Promise.all([
      fetchAffiliatePayoutBalance(supabase, user.id),
      ensureAffiliateConnectLoaded(supabase, user.id),
      fetchMyAffiliatePayoutRequests(supabase, user.id),
    ])

    let connectRow = connectRowInitial

    if (connectRow?.stripe_connected_account_id) {
      const sync = await syncAffiliateConnectStatus(user.id, { force: true })
      if (sync.affiliate) {
        connectRow = sync.affiliate
      } else if (!sync.ok && sync.error && process.env.NODE_ENV === "development") {
        devLog("[payouts] connect sync", sync.error)
      }
    }

    setAffiliateConnectRow(connectRow)

    const profileCode =
      contextProfile?.referral_code != null
        ? String(contextProfile.referral_code).trim()
        : ""
    const affiliateCode =
      connectRow?.code != null ? String(connectRow.code).trim() : ""
    /** Shown everywhere we previously used `referralCode` — profile wins, then `affiliates.code`. */
    const effectiveReferralCode = profileCode || affiliateCode || null

    const payoutRowsSafe = payoutsRes.error ? [] : payoutsRes.rows

    setReferralCode(effectiveReferralCode)

    if (balRes.error) {
      setBalanceRpcError(toUserFacingErrorMessage(balRes.error))
      setPayoutBalance(null)
    } else {
      setBalanceRpcError(null)
      setPayoutBalance(balRes.balance)
    }

    if (process.env.NODE_ENV === "development") {
      devLog("[payouts] affiliate_payout_balance raw RPC result", balRes.raw)
      devLog("[payouts] affiliate_payout_balance mapped for UI", balRes.balance)
    }

    setAffiliateRowId(connectRow?.id != null ? String(connectRow.id) : null)
    setPayoutRows(payoutRowsSafe)
    setLoading(false)
  }, [router, user, contextProfile?.referral_code])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- page data load
    void load()
  }, [load])

  /* Stripe return URL lands with ?setup=return; strip param after showing banner */
  useLayoutEffect(() => {
    if (typeof window === "undefined") return
    const p = new URLSearchParams(window.location.search)
    if (p.get("setup") === "return") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- client-only URL flag after Stripe redirect
      setReturnFromStripeSetup(true)
      window.history.replaceState({}, "", "/payouts")
    }
  }, [])

  const lifetimeCommissions = payoutBalance?.lifetimeCommissions ?? 0
  const totalAdjustments = payoutBalance?.totalAdjustments ?? 0
  const totalEarnings = payoutBalance?.totalEarnings ?? 0
  const totalPaidOut = payoutBalance?.totalPaid ?? 0
  const earningsSinceLastPayout = payoutBalance?.earningsSinceLastPayout ?? 0
  const availableToRequest = payoutBalance?.availableToRequest ?? 0
  const pendingReserved = payoutBalance?.pendingReserved ?? 0
  const approvedReserved = payoutBalance?.approvedReserved ?? 0
  /** Amounts treated as consumed from the lifetime pool (approved + paid requests). */
  const consumedApprovedAndPaid = Math.max(0, totalEarnings - earningsSinceLastPayout)
  const minimumPayout = payoutBalance?.minimumPayout ?? 100
  const rpcCanRequest = payoutBalance?.canRequest === true

  const hasPending = useMemo(
    () => payoutRows.some((r) => r.status === "pending"),
    [payoutRows]
  )

  const pendingList = payoutRows.filter((r) => r.status === "pending")
  const approvedList = payoutRows.filter((r) => r.status === "approved")
  const paidList = payoutRows.filter((r) => r.status === "paid")
  const rejectedList = payoutRows.filter((r) => r.status === "rejected")

  const isActiveAffiliate = Boolean(
    affiliateRowId &&
      affiliateConnectRow?.is_active !== false
  )

  const payoutSetupComplete = isAffiliatePayoutSetupComplete(affiliateConnectRow)

  const canRequestPayout = Boolean(
    affiliateRowId &&
      payoutSetupComplete &&
      !hasPending &&
      payoutBalance != null &&
      rpcCanRequest &&
      availableToRequest >= minimumPayout - 0.001
  )

  async function handleSubmitRequest(amount: number): Promise<{ error: string | null }> {
    if (!user?.id || !affiliateRowId) {
      return { error: "You must be an active affiliate to request a payout." }
    }
    if (amount <= 0 || !Number.isFinite(amount)) {
      return { error: "Enter an amount greater than zero." }
    }

    const { balance: freshBal, error: balErr } = await fetchAffiliatePayoutBalance(supabase, user.id)
    if (balErr || !freshBal) {
      return { error: "Could not verify your available balance. Try again." }
    }

    const minReq = freshBal.minimumPayout > 0 ? freshBal.minimumPayout : 100
    if (freshBal.availableToRequest < minReq - 0.001 || !freshBal.canRequest) {
      return {
        error: `You need at least $${minReq.toFixed(0)} available to request a payout.`,
      }
    }

    if (amount < minReq - 0.001) {
      return { error: `Minimum payout request is $${minReq.toFixed(0)}.` }
    }

    const cap = freshBal.availableToRequest
    if (amount > cap + 0.001) {
      return { error: `Amount cannot exceed available to request (${cap.toFixed(2)}).` }
    }

    if (hasPending) {
      return { error: "You already have a pending payout request." }
    }
    if (!isAffiliatePayoutSetupComplete(affiliateConnectRow)) {
      return {
        error: "Complete Stripe payout setup on the Affiliate Dashboard before requesting a payout.",
      }
    }

    const { error } = await insertAffiliatePayoutRequest(supabase, {
      user_id: user.id,
      affiliate_id: affiliateRowId,
      amount,
      status: "pending",
    })

    if (error) {
      return { error: toUserFacingErrorMessage(error) }
    }

    setSuccessBanner("Payout request submitted successfully")
    await load()
    return { error: null }
  }

  return (
    <>

      <div
        {...authUtilityPresentationRootProps}
        className={submissionPageShell}
      >
        <div className="mx-auto max-w-4xl px-4 py-8 max-lg:px-3 max-lg:py-5 sm:px-6 lg:p-10">
          <div className="mb-6 flex flex-col gap-3 max-lg:gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="min-w-0">
              <Link href="/affiliate/dashboard" className={`text-sm max-lg:hidden ${AUTH_UTILITY_LINK_UNDERLINE_CLASS}`}>
                ← Affiliate dashboard
              </Link>
              <h1 className={`mt-2 max-lg:hidden ${AUTH_UTILITY_TITLE_CLASS}`}>
                Payouts
              </h1>
              <p className={`mt-1 text-sm max-lg:mt-0 ${AUTH_UTILITY_BODY_CLASS}`}>
                Total earnings reflect recorded Stripe commissions ({Math.round(COMMISSION_RATE * 100)}% of paid
                invoices). Payout request statuses reserve or consume balance, not Stripe settlement timing. You
                need at least{" "}
                <strong className={AUTH_UTILITY_EMPHASIS_CLASS}>${minimumPayout.toFixed(0)}</strong>{" "}
                available before you can submit a payout request.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className={`${AFFILIATE_PRIMARY_BUTTON_CLASS} w-full sm:w-auto`}
            >
              Refresh
            </button>
          </div>

          {successBanner ? (
            <div
              className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-4 py-3 text-sm text-emerald-50"
              role="status"
            >
              <span>{successBanner}</span>
              <button
                type="button"
                className={`${AUTH_UTILITY_GHOST_BUTTON_CLASS} rounded-md px-3 py-1 text-xs`}
                onClick={() => setSuccessBanner(null)}
              >
                Dismiss
              </button>
            </div>
          ) : null}

          {returnFromStripeSetup ? (
            <div className="mb-6 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-50">
              You&apos;re back from Stripe. Your payout setup status is updated below.
            </div>
          ) : null}

          {loading ? (
            <SkeletonPayoutsPage />
          ) : (
            <>
              {balanceRpcError ? (
                <div className="mb-6 rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-3 text-sm text-red-100">
                  Could not load payout balance ({balanceRpcError}). Try Refresh. If this persists, the payout balance
                  function may need to be applied on the database.
                </div>
              ) : null}

              {affiliateRowId ? (
                <div className="mb-6">
                  <AffiliatePayoutSetupCard affiliateConnect={affiliateConnectRow} show />
                </div>
              ) : null}

              <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-5">
                <div className={AUTH_UTILITY_CARD_NESTED_CLASS}>
                  <p className="text-sm text-[color:var(--tt-text-muted)]">Lifetime commissions</p>
                  <p className={`mt-1 text-2xl font-bold tabular-nums ${AUTH_UTILITY_POSITIVE_CLASS}`}>
                    ${formatMoney(lifetimeCommissions)}
                  </p>
                  <p className="mt-1 text-xs text-[color:var(--tt-text-muted)]">
                    Gross commission from paid TraxPro invoices (before adjustments).
                  </p>
                </div>
                <div className={AUTH_UTILITY_CARD_NESTED_CLASS}>
                  <p className="text-sm text-[color:var(--tt-text-muted)]">Adjustments</p>
                  <p
                    className={`mt-1 text-2xl font-bold tabular-nums ${
                      totalAdjustments < 0
                        ? "text-[color:var(--tt-warning)]"
                        : "text-[color:var(--tt-text)]"
                    }`}
                  >
                    ${formatMoney(totalAdjustments)}
                  </p>
                  <p className="mt-1 text-xs text-[color:var(--tt-text-muted)]">
                    Refund and dispute corrections. May carry forward if already paid out.
                  </p>
                </div>
                <div className={AUTH_UTILITY_CARD_NESTED_CLASS}>
                  <p className="text-sm text-[color:var(--tt-text-muted)]">Net ledger</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-[color:var(--tt-accent)]">
                    ${formatMoney(totalEarnings)}
                  </p>
                  <p className={`mt-2 border-t border-[color:var(--tt-border)] pt-2 text-xs ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
                    Paid out (status paid):{" "}
                    <span className={`font-semibold tabular-nums ${AUTH_UTILITY_EMPHASIS_CLASS}`}>
                      ${formatMoney(totalPaidOut)}
                    </span>
                  </p>
                </div>
                <div className={AUTH_UTILITY_CARD_NESTED_CLASS}>
                  <p className="text-sm text-[color:var(--tt-text-muted)]">Earnings since last payout</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-[color:var(--tt-accent)]">
                    ${formatMoney(earningsSinceLastPayout)}
                  </p>
                  <p className="mt-2 text-xs text-[color:var(--tt-text-muted)]">
                    Total earnings minus amounts on                     <strong>approved</strong> or <strong>paid</strong> payout requests (${formatMoney(consumedApprovedAndPaid)}{" "}
                    consumed).
                  </p>
                </div>
                <div className={AUTH_UTILITY_CARD_NESTED_CLASS}>
                  <p className="text-sm text-[color:var(--tt-text-muted)]">Available to request</p>
                  <p className={`mt-1 text-2xl font-bold tabular-nums ${AUTH_UTILITY_EMPHASIS_CLASS}`}>
                    ${formatMoney(availableToRequest)}
                  </p>
                  <p className="mt-2 text-xs text-[color:var(--tt-text-muted)]">
                    Net since last payout (${formatMoney(earningsSinceLastPayout)}; may be negative) minus{" "}
                    <strong>pending</strong> (${formatMoney(pendingReserved)}), floored at $0.
                    Approved (${formatMoney(approvedReserved)}) is already deducted in “earnings since last payout”.
                  </p>
                </div>
                <div className={AUTH_UTILITY_CARD_NESTED_CLASS}>
                  <p className="text-sm text-[color:var(--tt-text-muted)]">Minimum payout</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-[color:var(--tt-warning)]">
                    ${formatMoney(minimumPayout)}
                  </p>
                  <p className="mt-2 text-xs text-[color:var(--tt-text-muted)]">
                    You need at least this much <strong>available</strong> before the Request
                    payout button unlocks.
                  </p>
                </div>
              </div>

              {payoutBalance?.lastPaidAt ? (
                <p className="mb-6 text-xs text-[color:var(--tt-text-muted)]">
                  Last paid payout request:{" "}
                  <span className="tabular-nums text-gray-400">{formatTs(payoutBalance.lastPaidAt)}</span>
                </p>
              ) : null}

              {!isActiveAffiliate ? (
                <div className="mb-8 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-4 text-sm text-amber-50">
                  You need an active affiliate referral code before you can request payouts.{" "}
                  <Link href="/affiliate/dashboard" className={AUTH_UTILITY_LINK_UNDERLINE_CLASS}>
                    Open the Affiliate Dashboard
                  </Link>{" "}
                  to apply or finish setup.
                </div>
              ) : referralCode && !affiliateRowId ? (
                <div className="mb-8 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-4 text-sm text-amber-50">
                  Your affiliate profile isn&apos;t fully linked yet. Contact support or visit{" "}
                  <Link href="/affiliate/dashboard" className={AUTH_UTILITY_LINK_UNDERLINE_CLASS}>
                    Affiliate Dashboard
                  </Link>
                  . Payout requests unlock once your account is connected.
                </div>
              ) : null}

              {affiliateRowId && isActiveAffiliate && !payoutSetupComplete ? (
                <div className="mb-8 rounded-xl border border-violet-500/35 bg-violet-500/10 px-4 py-3 text-sm text-violet-100">
                  Complete <strong className="text-white">Stripe payout setup</strong> before requesting a
                  payout.{" "}
                  <Link href="/affiliate/dashboard" className={AUTH_UTILITY_LINK_UNDERLINE_CLASS}>
                    Open Affiliate Dashboard
                  </Link>{" "}
                  and use <span className="font-medium text-white">Complete payout setup</span>.
                </div>
              ) : null}

              {affiliateRowId && hasPending ? (
                <div className="mb-8 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
                  You already have a <strong>pending</strong> payout request. Submit another only after this
                  one is approved, paid, or rejected.
                </div>
              ) : null}

              {affiliateRowId &&
              isActiveAffiliate &&
              payoutSetupComplete &&
              !hasPending &&
              payoutBalance &&
              !rpcCanRequest &&
              availableToRequest < minimumPayout - 0.001 ? (
                <div className="mb-8 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-sm text-amber-50">
                  You need at least <strong className="text-white">${minimumPayout.toFixed(0)}</strong> available to
                  request a payout. You currently have{" "}
                  <span className="tabular-nums font-semibold text-white">${formatMoney(availableToRequest)}</span>{" "}
                  available. Keep earning referrals until you reach the minimum.
                </div>
              ) : null}

              <div className="mb-10 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={!canRequestPayout || loading}
                  onClick={() => setModalOpen(true)}
                  className={`${AFFILIATE_PRIMARY_BUTTON_CLASS} px-5 py-2.5`}
                >
                  Request payout
                </button>
                {!canRequestPayout && affiliateRowId ? (
                  <span className="text-xs text-[color:var(--tt-text-muted)]">
                    {!payoutSetupComplete
                      ? "Finish Stripe payout setup on the Affiliate Dashboard first."
                      : balanceRpcError
                        ? "Fix balance loading to request a payout."
                        : hasPending
                          ? "Wait until your pending request is approved, paid, or rejected."
                          : payoutBalance && !rpcCanRequest && availableToRequest < minimumPayout - 0.001
                            ? `You need at least $${minimumPayout.toFixed(0)} available to request a payout.`
                            : payoutBalance && availableToRequest <= 0
                              ? pendingReserved > 0.001
                                ? `Nothing left to request. $${formatMoney(pendingReserved)} reserved by pending request(s).`
                                : `Nothing left to request. Remaining balance is consumed by approved or paid requests.`
                              : null}
                  </span>
                ) : null}
              </div>

              <div className="space-y-10">
                {payoutRows.length === 0 ? (
                  <div className={`${AUTH_UTILITY_CARD_NESTED_CLASS} p-10 text-center`}>
                    <p className={`text-sm font-medium ${AUTH_UTILITY_EMPHASIS_CLASS}`}>No payout requests yet</p>
                    <p className="mt-2 text-sm text-[color:var(--tt-text-muted)]">
                      When you submit a request, it will appear here with status updates.
                    </p>
                  </div>
                ) : null}

                {pendingList.length > 0 ? (
                  <section>
                    <h2 className={`mb-3 ${AUTH_UTILITY_SECTION_LABEL_CLASS}`}>
                      Pending
                    </h2>
                    <div className="space-y-2">
                      {pendingList.map((row) => (
                        <PayoutRequestCard key={row.id} row={row} />
                      ))}
                    </div>
                  </section>
                ) : null}

                {approvedList.length > 0 ? (
                  <section>
                    <h2 className={`mb-3 ${AUTH_UTILITY_SECTION_LABEL_CLASS}`}>
                      Approved (awaiting payout)
                    </h2>
                    <div className="space-y-2">
                      {approvedList.map((row) => (
                        <PayoutRequestCard key={row.id} row={row} />
                      ))}
                    </div>
                  </section>
                ) : null}

                {paidList.length > 0 ? (
                  <section>
                    <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-emerald-300/90">
                      Paid history
                    </h2>
                    <div className="space-y-2">
                      {paidList.map((row) => (
                        <PayoutRequestCard key={row.id} row={row} />
                      ))}
                    </div>
                  </section>
                ) : null}

                {rejectedList.length > 0 ? (
                  <section>
                    <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-red-300/90">
                      Rejected
                    </h2>
                    <div className="space-y-2">
                      {rejectedList.map((row) => (
                        <PayoutRequestCard key={row.id} row={row} />
                      ))}
                    </div>
                  </section>
                ) : null}
              </div>
            </>
          )}
        </div>
      </div>

      <AffiliatePayoutRequestModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        availableAmount={availableToRequest}
        minimumAmount={minimumPayout}
        onSubmit={handleSubmitRequest}
      />
    </>
  )
}
