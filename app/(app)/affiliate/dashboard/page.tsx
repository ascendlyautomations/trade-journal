"use client"

import "../../../utilityDesktopTheme.css"
import Link from "next/link"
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
import { AFFILIATE_PRIMARY_BUTTON_CLASS } from "@/lib/affiliateUi"
import { submissionPageShell } from "@/lib/submissionFormStyles"
import {
  AUTH_UTILITY_CARD_NESTED_CLASS,
  AUTH_UTILITY_GHOST_BUTTON_CLASS,
  AUTH_UTILITY_MONO_INPUT_CLASS,
  AUTH_UTILITY_MUTED_TEXT_CLASS,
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
  AUTH_UTILITY_PAGE_PAD_CLASS,
  AUTH_UTILITY_PRIMARY_BUTTON_CLASS,
} from "@/lib/authenticatedUtilityPageShell"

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
  const router = useRouter()
  const { user, profile: contextProfile } = useUserProfile()
  const [loading, setLoading] = useState(true)
  const [latestApp, setLatestApp] = useState<AffiliateApplicationRow | null>(null)
  const [referralCode, setReferralCode] = useState<string | null>(null)
  const [recordedEarnings, setRecordedEarnings] = useState(0)
  const [referredProfiles, setReferredProfiles] = useState<ReferredProfileRow[]>([])
  const [commissionByUserId, setCommissionByUserId] = useState<Record<string, number>>({})
  const [copyDone, setCopyDone] = useState(false)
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
      setReferredProfiles([])
      setCommissionByUserId({})
      setLoading(false)
      return
    }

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
      alert("Could not copy link")
    }
  }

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
        className={`tt-affiliate-dashboard tt-phase4-dark ${submissionPageShell}`}
      >
        <div
          className={`mx-auto w-full min-w-0 max-w-[1600px] ${AUTH_UTILITY_PAGE_PAD_CLASS}`}
        >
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
              <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className={`text-xs ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
                    <Link href="/affiliate-terms" className={AUTH_UTILITY_LINK_CLASS}>
                      Affiliate Terms
                    </Link>
                  </p>
                </div>
                <div className="flex items-center gap-2">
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

              <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className={AUTH_UTILITY_CARD_NESTED_CLASS}>
                  <p className={`text-sm ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>Total earnings</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-[color:var(--tt-positive)]">
                    ${recordedEarnings.toFixed(2)}
                  </p>
                  <p className={`mt-2 text-xs ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
                    {Math.round(COMMISSION_RATE * 100)}% of paid TraxPro invoices (Stripe).
                  </p>
                </div>
                <div className={AUTH_UTILITY_CARD_NESTED_CLASS}>
                  <p className={`text-sm ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>Total referrals</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-[color:var(--tt-text)]">
                    {totalReferrals}
                  </p>
                </div>
                <div className={AUTH_UTILITY_CARD_NESTED_CLASS}>
                  <p className={`text-sm ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>Affiliate code</p>
                  <p className="mt-1 break-all font-mono text-sm font-semibold text-[color:var(--tt-text)]">
                    {referralCode || "—"}
                  </p>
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
                  <h2 className="text-sm font-semibold uppercase tracking-wide text-[color:var(--tt-text-secondary)]">
                    Share your link
                  </h2>
                  <p className={`mt-3 text-xs ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>Referral link</p>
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
                              <p className="truncate font-medium text-white">
                                {u.username?.trim() || "User"}
                              </p>
                              <p className="mt-0.5 text-xs text-gray-400">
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
                              <p className="text-xs text-gray-400">Commission earned</p>
                              <p
                                className={`text-sm font-semibold tabular-nums ${
                                  u.commissionEarned > 0 ? "text-emerald-400" : "text-gray-400"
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
              <p className={`mb-6 max-w-2xl text-sm ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
                Join the TradeTraxs Affiliate Program and earn when traders you refer subscribe to
                TraxPro.
              </p>

              {dashboardPhase === "approved_processing" && (
                <div
                  className={`mb-6 rounded-xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-4 py-3 text-sm text-[color:var(--tt-text)]`}
                >
                  Your application was approved. Your affiliate code and dashboard tools are being
                  finalized — refresh shortly or contact support if this persists.
                </div>
              )}

              {dashboardPhase === "pending" && (
                <div
                  className={`mb-6 rounded-xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-4 py-3 text-sm text-[color:var(--tt-text)]`}
                >
                  <p>
                    Your affiliate application is <strong>under review</strong>.
                    {!latestApp?.has_edited ? (
                      <>
                        {" "}
                        Use <strong>Edit Application</strong> once to change your answers before a decision
                        is made.
                      </>
                    ) : null}
                  </p>
                  {latestApp?.has_edited ? (
                    <p className="mt-2 text-xs text-amber-200/90">
                      You have already used your one edit.
                    </p>
                  ) : null}
                </div>
              )}

              {dashboardPhase === "rejected" && (
                <div
                  className={`mb-6 rounded-xl border border-[color:color-mix(in_srgb,var(--tt-negative)_35%,var(--tt-border))] bg-[color:color-mix(in_srgb,var(--tt-negative)_8%,var(--tt-surface-nested))] px-4 py-3 text-sm text-[color:var(--tt-text)]`}
                >
                  Your previous application was <strong>not approved</strong>. You may submit a new
                  application when you&apos;re ready.
                </div>
              )}

              <section className={`mb-8 ${AUTH_UTILITY_CARD_NESTED_CLASS} sm:p-8`}>
                <h2 className="text-lg font-semibold text-[color:var(--tt-text)]">
                  TradeTraxs Affiliate Program
                </h2>
                <p className={`mt-3 text-sm leading-relaxed ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
                  Share TradeTraxs with your audience and earn commissions when referred traders upgrade to
                  TraxPro. Approved affiliates receive a personal referral link and code to track signups.
                </p>

                <ul className="mt-5 space-y-2 text-sm text-gray-300">
                  <li className="flex gap-2">
                    <span className="text-emerald-400" aria-hidden>
                      •
                    </span>
                    <span>Earn on qualified TraxPro subscriptions from your referrals</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="text-emerald-400" aria-hidden>
                      •
                    </span>
                    <span>Personal referral link and code after approval</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="text-emerald-400" aria-hidden>
                      •
                    </span>
                    <span>Dashboard to track referrals and request payouts</span>
                  </li>
                </ul>

                <div className="mt-6 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-4 py-3">
                  <p className="text-sm font-medium text-emerald-100">Commission</p>
                  <p className="mt-1 text-sm text-emerald-50/90">
                    Earn{" "}
                    <span className="font-semibold text-white">
                      {Math.round(COMMISSION_RATE * 100)}%
                    </span>{" "}
                    commission on each paid TraxPro subscription invoice from your referrals.
                  </p>
                </div>

                {(showApplyCta || dashboardPhase === "pending") && (
                  <div className="mt-6">
                    <button
                      type="button"
                      onClick={() => setShowAffiliateModal(true)}
                      className={applyButtonClassName}
                    >
                      {applyButtonLabel}
                    </button>
                  </div>
                )}
              </section>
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
