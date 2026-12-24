"use client"

import "../utilityDesktopTheme.css"
import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { supabase } from "../../lib/supabaseClient"
import {
  recordedAffiliateEarnings,
  resolveRecordedAffiliateEarnings,
} from "@/lib/affiliateEarnings"
import { useToast } from "@/app/components/ui"
import EmptyState from "@/app/components/ui/EmptyState"
import { submissionPageShell } from "@/lib/submissionFormStyles"
import {
  AUTH_UTILITY_CARD_NESTED_CLASS,
  AUTH_UTILITY_MONO_INPUT_CLASS,
  AUTH_UTILITY_PRIMARY_BUTTON_CLASS,
  AUTH_UTILITY_SECTION_LABEL_CLASS,
  AUTH_UTILITY_TITLE_CLASS,
  AUTH_UTILITY_LINK_CLASS,
  AUTH_UTILITY_MUTED_TEXT_CLASS,
  AUTH_UTILITY_EMPHASIS_CLASS,
  AUTH_UTILITY_POSITIVE_CLASS,
  AUTH_UTILITY_BODY_CLASS,
  authUtilityPresentationRootProps,
} from "@/lib/authenticatedUtilityPageShell"
import { SkeletonReferralsPage } from "@/app/components/ui/skeletons"
import { LOADING_COPY } from "@/lib/loadingCopy"
import { useUserProfile } from "@/lib/useUserProfile"
import { fetchSettingsProfileRow } from "@/lib/settingsProfileSync"
import { readSettingsProfileCache } from "@/lib/settingsProfileCache"
import {
  fetchAffiliateMembershipForUser,
  isAffiliateMembershipActive,
} from "@/lib/affiliateEligibility"
import { fetchAffiliatePayoutBalance } from "@/lib/affiliatePayoutBalance"

type ProfileRow = {
  id: string
  referral_code?: string | null
}

type ReferredProfile = {
  id: string
  username?: string | null
  subscription_status?: string | null
  created_at?: string | null
}

function formatJoinDate(raw: string | null | undefined): string {
  if (!raw) return "—"
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  })
}

function statusLabel(status: string | null | undefined): string {
  const s = String(status ?? "").toLowerCase().trim()
  if (!s) return "inactive"
  return s
}

function statusClass(status: string | null | undefined): string {
  const s = String(status ?? "").toLowerCase()
  if (s === "active") return AUTH_UTILITY_POSITIVE_CLASS
  if (s === "trialing") return "text-[color:var(--tt-warning)]"
  return AUTH_UTILITY_MUTED_TEXT_CLASS
}

export default function ReferralsPage() {
  const toast = useToast()
  const router = useRouter()
  const { user, profile: contextProfile } = useUserProfile()
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState<ProfileRow | null>(null)
  const [referrals, setReferrals] = useState<ReferredProfile[]>([])
  const [ledgerTotal, setLedgerTotal] = useState(0)
  const [copyDone, setCopyDone] = useState(false)
  const [affiliateApproved, setAffiliateApproved] = useState(false)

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

    if (!cachedProfile) {
      setProfile(null)
      setReferrals([])
      setLedgerTotal(0)
      setLoading(false)
      return
    }

    const membership = await fetchAffiliateMembershipForUser(supabase, user.id)
    const isApproved = Boolean(membership && isAffiliateMembershipActive(membership))
    setAffiliateApproved(isApproved)

    const affiliateCode = isApproved ? membership!.code.trim() : ""
    const mergedProfile: ProfileRow = {
      id: user.id,
      referral_code: affiliateCode || null,
    }
    setProfile(mergedProfile)

    if (!isApproved || !affiliateCode) {
      setReferrals([])
      setLedgerTotal(0)
      setLoading(false)
      return
    }

    const { balance } = await fetchAffiliatePayoutBalance(supabase, user.id)
    if (balance) {
      setLedgerTotal(balance.totalEarnings)
    } else {
      const { data: ledger, error: ledgerErr } = await supabase
        .from("referrals")
        .select("amount_earned")
        .eq("referrer_user_id", user.id)

      if (ledgerErr) {
        console.error("referrals ledger:", ledgerErr)
        setLedgerTotal(recordedAffiliateEarnings(cachedProfile.referral_earnings as number | null))
      } else {
        setLedgerTotal(
          resolveRecordedAffiliateEarnings(
            cachedProfile.referral_earnings as number | null | undefined,
            ledger
          )
        )
      }
    }

    const code = affiliateCode

    const { data: refRows, error: refErr } = await supabase
      .from("profiles")
      .select("id, username, subscription_status, created_at")
      .eq("referred_by", code)

    if (refErr) {
      console.error(refErr)
      setReferrals([])
    } else {
      setReferrals((refRows as ReferredProfile[]) ?? [])
    }

    setLoading(false)
  }, [router, user])

  useEffect(() => {
    void load()
  }, [load])

  const referralCode =
    profile?.referral_code != null ? String(profile.referral_code).trim() : ""

  const referralLink =
    typeof window !== "undefined" && referralCode
      ? `${window.location.origin}/login?ref=${encodeURIComponent(referralCode)}`
      : ""

  const totalReferrals = referrals.length
  const activeReferrals = referrals.filter(
    (r) => String(r.subscription_status ?? "").toLowerCase() === "active"
  ).length
  const totalEarnings = ledgerTotal

  async function copyLink() {
    if (!referralLink) return
    try {
      await navigator.clipboard.writeText(referralLink)
      setCopyDone(true)
      window.setTimeout(() => setCopyDone(false), 2000)
    } catch (e) {
      console.error(e)
      toast.error("Could not copy link")
    }
  }

  if (!loading && !affiliateApproved) {
    return (
      <div
        {...authUtilityPresentationRootProps}
        className={`${submissionPageShell} max-lg:px-3 max-lg:py-5 sm:px-6 lg:px-8`}
      >
        <div className="mx-auto max-w-5xl">
          <EmptyState
            title="Affiliate program required"
            description="Referral stats and earnings are available to approved affiliates only. Apply from the affiliate dashboard — general profile referral codes are not used for commissions."
            action={
              <Link href="/affiliate/dashboard" className={AUTH_UTILITY_PRIMARY_BUTTON_CLASS}>
                Go to affiliate dashboard
              </Link>
            }
          />
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div
        {...authUtilityPresentationRootProps}
        className={`${submissionPageShell} max-lg:px-3 max-lg:py-5 sm:px-6 lg:px-8`}
      >
        <div className="mx-auto max-w-5xl">
          <div className="mb-8">
            <h1 className={`${AUTH_UTILITY_TITLE_CLASS} max-lg:hidden`}>
              Referral stats
            </h1>
            <p className={`mt-2 text-sm ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>{LOADING_COPY.referrals}</p>
          </div>
          <SkeletonReferralsPage />
        </div>
      </div>
    )
  }

  return (
    <>

      <div
        {...authUtilityPresentationRootProps}
        className={`${submissionPageShell} max-lg:px-3 max-lg:py-5 sm:px-6 lg:px-8`}
      >
        <div className="mx-auto max-w-5xl">
          <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className={`${AUTH_UTILITY_TITLE_CLASS} max-lg:hidden`}>
                Referral stats
              </h1>
              <p className={`mt-1 text-sm max-lg:mt-0 ${AUTH_UTILITY_BODY_CLASS}`}>
                Track earnings, invites, and who joined with your link
              </p>
            </div>
            <Link
              href="/affiliate/dashboard"
              className={`text-sm ${AUTH_UTILITY_LINK_CLASS} max-lg:self-start`}
            >
              Affiliate dashboard →
            </Link>
          </div>

          <div className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            <div className={AUTH_UTILITY_CARD_NESTED_CLASS}>
              <p className={`text-xs font-medium uppercase tracking-wide ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
                Total earnings
              </p>
              <p className={`mt-2 text-2xl font-bold ${AUTH_UTILITY_POSITIVE_CLASS}`}>
                ${totalEarnings.toFixed(2)}
              </p>
            </div>
            <div className={AUTH_UTILITY_CARD_NESTED_CLASS}>
              <p className={`text-xs font-medium uppercase tracking-wide ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
                Total referrals
              </p>
              <p className={`mt-2 text-2xl font-bold ${AUTH_UTILITY_EMPHASIS_CLASS}`}>{totalReferrals}</p>
            </div>
            <div className={AUTH_UTILITY_CARD_NESTED_CLASS}>
              <p className={`text-xs font-medium uppercase tracking-wide ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
                Active referrals
              </p>
              <p className="mt-2 text-2xl font-bold text-[color:var(--tt-accent)]">{activeReferrals}</p>
            </div>
          </div>

          <div className={`mb-8 ${AUTH_UTILITY_CARD_NESTED_CLASS}`}>
            <h2 className={AUTH_UTILITY_SECTION_LABEL_CLASS}>
              Your referral link
            </h2>
            <p className={`mt-1 text-sm ${AUTH_UTILITY_BODY_CLASS}`}>
              Share this link. Signups will attribute to your account when they register.
            </p>
            {!referralCode ? (
              <p className="mt-4 text-sm text-[color:var(--tt-warning)]">
                You don&apos;t have a referral code on your profile yet. Visit{" "}
                <Link href="/affiliate/dashboard" className={AUTH_UTILITY_LINK_CLASS}>
                  Affiliate
                </Link>{" "}
                to get set up.
              </p>
            ) : (
              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                <input
                  readOnly
                  value={referralLink}
                  className={AUTH_UTILITY_MONO_INPUT_CLASS}
                />
                <button
                  type="button"
                  onClick={() => void copyLink()}
                  className={`shrink-0 ${AUTH_UTILITY_PRIMARY_BUTTON_CLASS}`}
                >
                  {copyDone ? "Copied!" : "Copy link"}
                </button>
              </div>
            )}
          </div>

          <div className={AUTH_UTILITY_CARD_NESTED_CLASS}>
            <h2 className={AUTH_UTILITY_SECTION_LABEL_CLASS}>
              Referred users
            </h2>
            <p className={`mt-1 text-sm ${AUTH_UTILITY_BODY_CLASS}`}>
              People who signed up with your referral code
            </p>

            {referrals.length === 0 ? (
              <EmptyState
                icon="🔗"
                title="No referrals yet"
                description="Share your link to start earning when traders join TradeTraxs."
                action={
                  referralCode ? (
                    <button
                      type="button"
                      onClick={() => void copyLink()}
                      className={AUTH_UTILITY_PRIMARY_BUTTON_CLASS}
                    >
                      {copyDone ? "Copied!" : "Copy referral link"}
                    </button>
                  ) : undefined
                }
                className="mt-6 border-0 bg-transparent py-6"
              />
            ) : (
              <ul className="mt-4 divide-y divide-[color:var(--tt-border)]">
                {referrals.map((r) => (
                  <li
                    key={r.id}
                    className="flex flex-col gap-1 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <span className={`font-medium ${AUTH_UTILITY_EMPHASIS_CLASS}`}>
                      {r.username?.trim() || "User"}
                    </span>
                    <div className="flex flex-wrap items-center gap-4 text-sm">
                      <span className={statusClass(r.subscription_status)}>
                        {statusLabel(r.subscription_status)}
                      </span>
                      <span className={AUTH_UTILITY_MUTED_TEXT_CLASS}>
                        Joined {formatJoinDate(r.created_at)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
