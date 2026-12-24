"use client"

import Link from "next/link"
import "../affiliateDashboardV2Canvas.css"
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabaseClient"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import AffiliateApplyModal from "@/app/components/AffiliateApplyModal"
import AffiliatePayoutSetupCard from "@/app/components/AffiliatePayoutSetupCard"
import {
  COMMISSION_RATE,
  recordedAffiliateEarnings,
  resolveRecordedAffiliateEarnings,
} from "@/lib/affiliateEarnings"
import {
  type AffiliateConnectRow,
} from "@/lib/affiliateStripeConnect"
import { fetchLatestAffiliateApplication, type AffiliateApplicationRow } from "@/lib/affiliateApplication"
import {
  ensureAffiliateConnectLoaded,
} from "@/lib/affiliateDataRepository"
import { syncAffiliateConnectStatus } from "@/lib/affiliateConnectSyncClient"
import {
  classifyReferredSubscriberStatus,
  formatAffiliateReferralJoinDate,
  referredSubscriberStatusBadgeClass,
  referredSubscriberStatusLabel,
  referredSubscriberStatusOrder,
  sumCommissionByReferredUser,
  type ReferredSubscriberStatus,
} from "@/lib/affiliateReferredUserStatus"
import AffiliateDashboardProgramLanding from "@/app/components/affiliate/AffiliateDashboardProgramLanding"
import { useToast } from "@/app/components/ui"
import { AFFILIATE_PRIMARY_BUTTON_CLASS } from "@/lib/affiliateUi"
import { AUTH_PAGE_CONTAINER_CLASS } from "@/lib/authenticatedPageShell"
import {
  AUTH_UTILITY_CARD_NESTED_CLASS,
  AUTH_UTILITY_GHOST_BUTTON_CLASS,
  AUTH_UTILITY_MONO_INPUT_CLASS,
  AUTH_UTILITY_MUTED_TEXT_CLASS,
  AUTH_UTILITY_POSITIVE_CLASS,
  authUtilityPresentationRootProps,
} from "@/lib/authenticatedUtilityPageShell"
import {
  SkeletonAffiliateDashboardPage,
} from "@/app/components/ui/skeletons"
import { useUserProfile } from "@/lib/useUserProfile"
import { fetchSettingsProfileRow } from "@/lib/settingsProfileSync"
import { readSettingsProfileCache } from "@/lib/settingsProfileCache"
import {
  fetchAffiliateMembershipForUser,
  isApprovedAffiliatePhase,
  resolveAffiliateDashboardPhase,
  type AffiliateDashboardPhase,
} from "@/lib/affiliateEligibility"
import {
  AUTH_UTILITY_LINK_CLASS,
  AUTH_UTILITY_PRIMARY_BUTTON_CLASS,
} from "@/lib/authenticatedUtilityPageShell"
import { useScrollPageTopOnMount } from "@/lib/useScrollPageTopOnMount"
import {
  fetchAffiliatePayoutBalance,
  type AffiliatePayoutBalance,
} from "@/lib/affiliatePayoutBalance"
import {
  fetchAffiliateOwnRedemptionStats,
  type AffiliateOwnRedemptionStats,
} from "@/lib/affiliateRedemptionStats"
import {
  appleOfferCodeSetupStatusLabel,
  resolveAppleOfferCodeSetupStatus,
} from "@/lib/affiliateAppleOfferSetupStatus"

type MeProfile = {
  id: string
  referral_code?: string | null
  referral_earnings?: number | null
}

type ReferredProfileRow = {
  id: string
  username?: string | null
  avatar_url?: string | null
  created_at?: string | null
  subscription_status?: string | null
}

type ReferredUserDisplayRow = ReferredProfileRow & {
  status: ReferredSubscriberStatus
  commissionEarned: number
}

export default function AffiliateDashboard() {
  useScrollPageTopOnMount()
  const toast = useToast()
  const router = useRouter()
  const { user, profile: contextProfile } = useUserProfile()
  const [loading, setLoading] = useState(true)
  const [latestApp, setLatestApp] = useState<AffiliateApplicationRow | null>(null)
  const [referralCode, setReferralCode] = useState<string | null>(null)
  const [recordedEarnings, setRecordedEarnings] = useState(0)
  const [payoutBalance, setPayoutBalance] = useState<AffiliatePayoutBalance | null>(null)
  const [redemptionStats, setRedemptionStats] = useState<AffiliateOwnRedemptionStats | null>(null)
  const [referredProfiles, setReferredProfiles] = useState<ReferredProfileRow[]>([])
  const [commissionByUserId, setCommissionByUserId] = useState<Record<string, number>>({})
  const [copyDone, setCopyDone] = useState(false)
  const [copyCodeDone, setCopyCodeDone] = useState(false)
  const [showAffiliateModal, setShowAffiliateModal] = useState(false)
  const [affiliateConnect, setAffiliateConnect] = useState<AffiliateConnectRow | null>(null)
  const [returnFromStripe, setReturnFromStripe] = useState(false)
  const [baseUrl, setBaseUrl] = useState(
    process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"
  )
  const [dashboardPhase, setDashboardPhase] =
    useState<AffiliateDashboardPhase>("never_applied")

  const isPending = dashboardPhase === "pending"
  const applicationLocked = Boolean(isPending && latestApp?.has_edited)
  const isApprovedDashboard =
    dashboardPhase === "approved_active" ||
    dashboardPhase === "approved_suspended"
  const isSuspendedAffiliate = dashboardPhase === "approved_suspended"

  const load = useCallback(async () => {
    setLoading(true)

    if (!user) {
      setLoading(false)
      router.push("/login")
      return
    }

    const cachedProfile =
      readSettingsProfileCache(user.id) ??
      (await fetchSettingsProfileRow(supabase, user.id).catch(() => null))

    const [appRes, connectRowInitial] = await Promise.all([
      fetchLatestAffiliateApplication(supabase, user.id),
      ensureAffiliateConnectLoaded(supabase, user.id),
    ])

    setLatestApp(appRes)

    const membership = user
      ? await fetchAffiliateMembershipForUser(supabase, user.id)
      : null
    const phase = resolveAffiliateDashboardPhase({
      application: appRes,
      affiliate: membership,
    })
    setDashboardPhase(phase)

    let connectRow = connectRowInitial

    if (connectRow?.stripe_connected_account_id) {
      const sync = await syncAffiliateConnectStatus(user.id)
      if (sync.affiliate) {
        connectRow = sync.affiliate
      } else if (!sync.ok && sync.error && process.env.NODE_ENV === "development") {
        console.warn("[affiliate dashboard] connect sync:", sync.error)
      }
    }

    setAffiliateConnect(connectRow)

    const profile = cachedProfile as MeProfile | null

    const affiliateCode =
      membership?.code && isApprovedAffiliatePhase(phase)
        ? membership.code.trim()
        : ""

    setReferralCode(affiliateCode || null)

    if (!affiliateCode || !isApprovedAffiliatePhase(phase)) {
      setRecordedEarnings(0)
      setPayoutBalance(null)
      setRedemptionStats(null)
      setReferredProfiles([])
      setCommissionByUserId({})
      setLoading(false)
      return
    }

    const [balRes, redRes] = await Promise.all([
      fetchAffiliatePayoutBalance(supabase, user.id),
      fetchAffiliateOwnRedemptionStats(supabase, user.id),
    ])
    if (balRes.balance) {
      setPayoutBalance(balRes.balance)
    } else {
      setPayoutBalance(null)
    }
    setRedemptionStats(redRes.stats)

    let earnings = recordedAffiliateEarnings(profile?.referral_earnings)
    if (earnings === 0) {
      const { data: ledger } = await supabase
        .from("referrals")
        .select("amount_earned")
        .eq("referrer_user_id", user.id)
      earnings = resolveRecordedAffiliateEarnings(profile?.referral_earnings, ledger)
    }
    setRecordedEarnings(earnings)

    const [referredRes, ledgerRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, username, avatar_url, created_at, subscription_status")
        .eq("referred_by", affiliateCode),
      supabase
        .from("referrals")
        .select("referred_user_id, amount_earned")
        .eq("referrer_user_id", user.id),
    ])

    if (referredRes.error) {
      console.error(referredRes.error)
      setReferredProfiles([])
    } else {
      setReferredProfiles((referredRes.data as ReferredProfileRow[]) ?? [])
    }

    if (ledgerRes.error) {
      console.error("[affiliate dashboard] referrals ledger:", ledgerRes.error)
      setCommissionByUserId({})
    } else {
      const commissionMap = sumCommissionByReferredUser(ledgerRes.data)
      setCommissionByUserId(Object.fromEntries(commissionMap))
    }

    setLoading(false)
  }, [router, user, contextProfile?.referral_code])

  useEffect(() => {
    void load()
  }, [load])

  useLayoutEffect(() => {
    if (typeof window === "undefined") return
    const p = new URLSearchParams(window.location.search)
    const openApply = p.get("apply") === "true"
    const returningFromStripe =
      p.get("connect") === "return" || p.get("setup") === "return"

    if (returningFromStripe) {
      setReturnFromStripe(true)
    }
    if (openApply) {
      setShowAffiliateModal(true)
    }
    if (returningFromStripe || openApply) {
      window.history.replaceState({}, "", "/affiliate/dashboard")
    }
  }, [])

  useEffect(() => {
    if (typeof window !== "undefined") {
      setBaseUrl(window.location.origin)
    }
  }, [])

  const referralLink = referralCode ? `${baseUrl}?ref=${encodeURIComponent(referralCode)}` : ""

  const totalReferrals = referredProfiles.length

  const referredUserRows = useMemo((): ReferredUserDisplayRow[] => {
    return referredProfiles.map((profile) => ({
      ...profile,
      status: classifyReferredSubscriberStatus(profile.subscription_status),
      commissionEarned: commissionByUserId[profile.id] ?? 0,
    }))
  }, [commissionByUserId, referredProfiles])

  const sortedReferredUsers = useMemo(() => {
    return [...referredUserRows].sort((a, b) => {
      const statusDiff =
        referredSubscriberStatusOrder(a.status) - referredSubscriberStatusOrder(b.status)
      if (statusDiff !== 0) return statusDiff
      const aTime = a.created_at ? new Date(a.created_at).getTime() : 0
      const bTime = b.created_at ? new Date(b.created_at).getTime() : 0
      return bTime - aTime
    })
  }, [referredUserRows])

  const trialUserCount = useMemo(
    () => referredUserRows.filter((r) => r.status === "trial").length,
    [referredUserRows]
  )
  const activeSubscriberCount = useMemo(
    () => referredUserRows.filter((r) => r.status === "active").length,
    [referredUserRows]
  )
  const cancelledSubscriberCount = useMemo(
    () => referredUserRows.filter((r) => r.status === "cancelled").length,
    [referredUserRows]
  )

  async function copyLink() {
    if (!referralLink) return
    try {
      await navigator.clipboard.writeText(referralLink)
      setCopyDone(true)
      window.setTimeout(() => setCopyDone(false), 2000)
    } catch {
      toast.error({
        title: "Could not copy",
        message: "Try again or copy the link manually.",
      })
    }
  }

  async function copyCode() {
    if (!referralCode) return
    try {
      await navigator.clipboard.writeText(referralCode)
      setCopyCodeDone(true)
      window.setTimeout(() => setCopyCodeDone(false), 2000)
    } catch {
      toast.error({
        title: "Could not copy",
        message: "Try again or copy the code manually.",
      })
    }
  }

  const minimumPayout = payoutBalance?.minimumPayout ?? 100
  const appleSetupStatus = resolveAppleOfferCodeSetupStatus({
    isApprovedAffiliate: isApprovedDashboard && !isSuspendedAffiliate,
    affiliateCode: referralCode,
    appleRedemptions: redemptionStats?.appleRedemptions ?? 0,
  })

  async function afterModalSubmit() {
    setShowAffiliateModal(false)
    await load()
  }

  const showApplyCta =
    dashboardPhase === "never_applied" || dashboardPhase === "rejected"

  const showPayoutSetupSection = Boolean(
    dashboardPhase === "approved_active" && affiliateConnect?.id
  )

  const applyButtonLabel = applicationLocked
    ? "View Application"
    : isPending
      ? "View Application"
      : "Become an Affiliate"

  const applyButtonClassName = applicationLocked
    ? `${AUTH_UTILITY_GHOST_BUTTON_CLASS} px-5 py-2.5 font-semibold opacity-60`
    : `${AFFILIATE_PRIMARY_BUTTON_CLASS} px-5 py-2.5`

  return (
    <>
      <div
        {...authUtilityPresentationRootProps}
        className="tt-affiliate-v2-page tt-affiliate-dashboard min-h-0 w-full"
        data-tt-affiliate-v2=""
      >
        <div className={`${AUTH_PAGE_CONTAINER_CLASS} max-lg:px-3 pb-8 pt-1 md:pt-2`}>
          {loading ? (
            <SkeletonAffiliateDashboardPage />
          ) : isApprovedDashboard ? (
            <>
              {isSuspendedAffiliate ? (
                <div
                  className={`mb-6 rounded-xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-4 py-3 text-sm text-[color:var(--tt-text-secondary)]`}
                >
                  Your affiliate account is <strong>suspended</strong>. Referral
                  links and new commissions are disabled. Contact support if you
                  believe this is an error.
                </div>
              ) : null}
              <div className="tt-affiliate-v2-toolbar">
                <p className={`text-xs ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
                  <Link href="/affiliate-terms" className={AUTH_UTILITY_LINK_CLASS}>
                    Affiliate Terms
                  </Link>
                  {" · "}
                  <Link href="/affiliate" className={AUTH_UTILITY_LINK_CLASS}>
                    Program overview
                  </Link>
                </p>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {!isSuspendedAffiliate ? (
                    <>
                      {(showApplyCta || isPending) && (
                        <button
                          type="button"
                          onClick={() => setShowAffiliateModal(true)}
                          className={applyButtonClassName}
                        >
                          {applyButtonLabel}
                        </button>
                      )}
                      <Link href="/payouts" className={AUTH_UTILITY_PRIMARY_BUTTON_CLASS}>
                        Payouts
                      </Link>
                    </>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void load()}
                    disabled={loading}
                    className={AUTH_UTILITY_PRIMARY_BUTTON_CLASS}
                  >
                    Refresh
                  </button>
                </div>
              </div>

              {returnFromStripe ? (
                <div
                  className={`mb-6 rounded-xl border border-[color:color-mix(in_srgb,var(--tt-positive)_35%,var(--tt-border))] bg-[color:color-mix(in_srgb,var(--tt-positive)_10%,var(--tt-surface-nested))] px-4 py-3 text-sm text-[color:var(--tt-text)]`}
                >
                  You&apos;re back from Stripe. Your payout setup status is updated below.
                </div>
              ) : null}

              <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div className={AUTH_UTILITY_CARD_NESTED_CLASS}>
                  <p className={`text-sm ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>Lifetime commissions</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-[color:var(--tt-positive)]">
                    $
                    {(payoutBalance?.lifetimeCommissions ?? recordedEarnings).toFixed(2)}
                  </p>
                  <p className={`mt-2 text-xs ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
                    {Math.round(COMMISSION_RATE * 100)}% of paid TraxPro invoices (before refunds/disputes).
                  </p>
                </div>
                <div className={AUTH_UTILITY_CARD_NESTED_CLASS}>
                  <p className={`text-sm ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>Adjustments</p>
                  <p
                    className={`mt-1 text-2xl font-bold tabular-nums ${
                      (payoutBalance?.totalAdjustments ?? 0) < 0
                        ? "text-[color:var(--tt-warning)]"
                        : "text-[color:var(--tt-text)]"
                    }`}
                  >
                    ${(payoutBalance?.totalAdjustments ?? 0).toFixed(2)}
                  </p>
                  <p className={`mt-2 text-xs ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
                    Refunds and disputes (carried against future payouts when already paid out).
                  </p>
                </div>
                <div className={AUTH_UTILITY_CARD_NESTED_CLASS}>
                  <p className={`text-sm ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>Net ledger</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-[color:var(--tt-accent)]">
                    ${(payoutBalance?.totalEarnings ?? recordedEarnings).toFixed(2)}
                  </p>
                  <p className={`mt-2 text-xs ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
                    Paid:{" "}
                    <span className="tabular-nums font-semibold">
                      ${(payoutBalance?.totalPaid ?? 0).toFixed(2)}
                    </span>
                    {" · "}
                    Available:{" "}
                    <span className="tabular-nums font-semibold text-[color:var(--tt-positive)]">
                      ${(payoutBalance?.availableToRequest ?? 0).toFixed(2)}
                    </span>
                  </p>
                  <p className={`mt-2 text-xs ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
                    ${minimumPayout.toFixed(0)} minimum per payout request.
                  </p>
                </div>
              </div>

              <div className="mb-6">
                <div className={`${AUTH_UTILITY_CARD_NESTED_CLASS}`}>
                  <h2 className="text-sm font-semibold uppercase tracking-wide text-[color:var(--tt-text-secondary)]">
                    Redemption statistics (not commissions)
                  </h2>
                  <p className={`mt-1 text-xs ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
                    Counts only — not payable commissions. Apple redemptions may include trials;
                    Stripe counts paid invoice attributions.
                  </p>
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <p className={`text-sm ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>Stripe</p>
                      <p className="mt-1 text-xl font-bold tabular-nums text-[color:var(--tt-text)]">
                        {redemptionStats?.stripeRedemptions ?? 0}
                      </p>
                    </div>
                    <div>
                      <p className={`text-sm ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>Apple</p>
                      <p className="mt-1 text-xl font-bold tabular-nums text-[color:var(--tt-text)]">
                        {redemptionStats?.appleRedemptions ?? 0}
                      </p>
                    </div>
                    <div>
                      <p className={`text-sm ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>Total</p>
                      <p className="mt-1 text-xl font-bold tabular-nums text-[color:var(--tt-accent)]">
                        {redemptionStats?.totalRedemptions ?? 0}
                      </p>
                    </div>
                  </div>
                  <p className={`mt-3 text-xs ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
                    Apple data last synced:{" "}
                    <span className="tabular-nums">
                      {redemptionStats?.appleLastSyncedAt
                        ? new Date(redemptionStats.appleLastSyncedAt).toLocaleString()
                        : "—"}
                    </span>
                    {" · "}
                    App Store Connect:{" "}
                    <span className="font-medium text-[color:var(--tt-text)]">
                      {appleOfferCodeSetupStatusLabel(appleSetupStatus)}
                    </span>
                  </p>
                  {appleSetupStatus === "needs_asc_code" ? (
                    <p className="mt-2 text-xs text-[color:var(--tt-text-secondary)]">
                      Create a custom offer code <strong className="font-mono">{referralCode}</strong> in
                      App Store Connect (must match your affiliate code). iOS uses Apple&apos;s native
                      redeem sheet — we only report redemptions here; no Apple commission is calculated.
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className={AUTH_UTILITY_CARD_NESTED_CLASS}>
                  <p className={`text-sm ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>Trial users</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-[color:var(--tt-text)]">
                    {trialUserCount}
                  </p>
                  <p className={`mt-2 text-xs ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
                    In free trial — no commission until they pay.
                  </p>
                </div>
                <div className={AUTH_UTILITY_CARD_NESTED_CLASS}>
                  <p className={`text-sm ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>Active subscribers</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-[color:var(--tt-positive)]">
                    {activeSubscriberCount}
                  </p>
                </div>
                <div className={AUTH_UTILITY_CARD_NESTED_CLASS}>
                  <p className={`text-sm ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>Cancelled</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-[color:var(--tt-negative)]">
                    {cancelledSubscriberCount}
                  </p>
                </div>
              </div>

              <div className="mb-6">
                <AffiliatePayoutSetupCard affiliateConnect={affiliateConnect} show={showPayoutSetupSection} />
              </div>

              {!isSuspendedAffiliate && referralCode ? (
                <div className={`mb-6 ${AUTH_UTILITY_CARD_NESTED_CLASS}`}>
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <h2 className="text-sm font-semibold uppercase tracking-wide text-[color:var(--tt-text-secondary)]">
                      Share link &amp; code
                    </h2>
                    <p className={`text-xs tabular-nums ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
                      {totalReferrals} referred user{totalReferrals === 1 ? "" : "s"}
                    </p>
                  </div>
                  <p className={`mt-1 text-sm ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
                    Web checkout uses your Stripe promo; iOS uses the matching App Store custom code.
                  </p>
                  <div className="mt-4 space-y-3">
                    <div>
                      <p className={`text-xs ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>Referral link</p>
                      <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                        <input
                          readOnly
                          value={referralLink}
                          className={AUTH_UTILITY_MONO_INPUT_CLASS}
                          aria-label="Affiliate referral link"
                        />
                        <button
                          type="button"
                          onClick={() => void copyLink()}
                          className={`shrink-0 ${AUTH_UTILITY_PRIMARY_BUTTON_CLASS}`}
                        >
                          {copyDone ? "Copied!" : "Copy link"}
                        </button>
                      </div>
                    </div>
                    <div>
                      <p className={`text-xs ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>Promotional code</p>
                      <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                        <input
                          readOnly
                          value={referralCode}
                          className={AUTH_UTILITY_MONO_INPUT_CLASS}
                          aria-label="Promotional code"
                        />
                        <button
                          type="button"
                          onClick={() => void copyCode()}
                          className={`shrink-0 ${AUTH_UTILITY_GHOST_BUTTON_CLASS} px-4 py-2.5 font-semibold`}
                        >
                          {copyCodeDone ? "Copied!" : "Copy code"}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              <div>
                <h2 className="mb-4 text-lg font-semibold text-[color:var(--tt-text)]">
                  Referred users
                </h2>

                {sortedReferredUsers.length === 0 ? (
                  <p
                    className={`${AUTH_UTILITY_CARD_NESTED_CLASS} text-center text-sm ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}
                  >
                    You have no referrals yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {sortedReferredUsers.map((u) => (
                      <div
                        key={u.id}
                        className={`${AUTH_UTILITY_CARD_NESTED_CLASS} p-4`}
                      >
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex min-w-0 items-center gap-3">
                            <ProfileAvatarImg src={u.avatar_url} className="h-10 w-10 shrink-0" />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-[color:var(--tt-text)]">
                                {u.username?.trim() || "User"}
                              </p>
                              <p className={`mt-0.5 text-xs ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
                                Joined {formatAffiliateReferralJoinDate(u.created_at)}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${referredSubscriberStatusBadgeClass(u.status)}`}
                            >
                              {referredSubscriberStatusLabel(u.status)}
                            </span>
                            <div className="text-right">
                              <p className={`text-xs ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
                                Commission earned
                              </p>
                              <p
                                className={`text-sm font-semibold tabular-nums ${
                                  u.commissionEarned > 0
                                    ? AUTH_UTILITY_POSITIVE_CLASS
                                    : AUTH_UTILITY_MUTED_TEXT_CLASS
                                }`}
                              >
                                ${u.commissionEarned.toFixed(2)}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              {dashboardPhase === "approved_processing" && (
                <div className="tt-affiliate-v2-status-banner" role="status">
                  Your application was approved. Your affiliate code and dashboard tools are being
                  finalized — refresh shortly or contact support if this persists.
                </div>
              )}

              {dashboardPhase === "pending" && (
                <div className="tt-affiliate-v2-status-banner" role="status">
                  <p>
                    Your affiliate application is <strong>under review</strong>.
                    {!latestApp?.has_edited ? (
                      <>
                        {" "}
                        Use <strong>Edit Application</strong> once to change your answers before a
                        decision is made.
                      </>
                    ) : null}
                  </p>
                  {latestApp?.has_edited ? (
                    <p className={`mt-2 text-xs ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
                      You have already used your one edit.
                    </p>
                  ) : null}
                </div>
              )}

              {dashboardPhase === "rejected" && (
                <div
                  className="tt-affiliate-v2-status-banner tt-affiliate-v2-status-banner--negative"
                  role="status"
                >
                  Your previous application was <strong>not approved</strong>. You may submit a new
                  application when you&apos;re ready.
                </div>
              )}

              <AffiliateDashboardProgramLanding
                showApplyButton={showApplyCta || dashboardPhase === "pending"}
                applyButtonLabel={applyButtonLabel}
                applyButtonClassName={applyButtonClassName}
                onApply={() => setShowAffiliateModal(true)}
              />
            </>
          )}
        </div>
      </div>

      <AffiliateApplyModal
        open={showAffiliateModal}
        onClose={() => setShowAffiliateModal(false)}
        onSubmit={() => afterModalSubmit()}
        prefillFrom={latestApp}
        title={applicationLocked ? "View application" : "Affiliate application"}
      />
    </>
  )
}
