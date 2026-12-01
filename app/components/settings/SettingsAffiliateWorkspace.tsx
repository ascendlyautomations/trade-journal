"use client"

import AffiliatePayoutSetupCard from "@/app/components/AffiliatePayoutSetupCard"
import type { AffiliateApplicationRow } from "@/lib/affiliateApplication"
import type { AffiliateConnectRow } from "@/lib/affiliateStripeConnect"
import {
  AFFILIATE_PAYOUT_ROUTE,
  buildAffiliateReferralLink,
  formatAffiliateEarningsDisplay,
} from "@/lib/settings/affiliateSettingsPresentation"
import {
  SETTINGS_V2_BTN_PRIMARY,
  SETTINGS_V2_BTN_SECONDARY,
  SETTINGS_V2_CARD,
  SETTINGS_V2_GROUP_TITLE,
  SETTINGS_V2_INPUT,
  SETTINGS_V2_READONLY,
  SETTINGS_V2_STACK,
} from "@/app/components/settings/settingsV2Chrome"

type Props = {
  userEmail: string | undefined
  referralCode: string
  referralOrigin: string
  referralCount: number
  referralEarnings: unknown
  latestApp: AffiliateApplicationRow | null
  affiliateConnect: AffiliateConnectRow | null
  showAffiliateApplyCta: boolean
  isAffiliatePending: boolean
  affiliateApplicationLocked: boolean
  showAffiliatePayoutSetup: boolean
  onOpenApplyModal: () => void
  onCopyReferralLink: () => void | Promise<void>
  onCopyReferralCode: () => void | Promise<void>
}

export default function SettingsAffiliateWorkspace({
  userEmail,
  referralCode,
  referralOrigin,
  referralCount,
  referralEarnings,
  latestApp,
  affiliateConnect,
  showAffiliateApplyCta,
  isAffiliatePending,
  affiliateApplicationLocked,
  showAffiliatePayoutSetup,
  onOpenApplyModal,
  onCopyReferralLink,
  onCopyReferralCode,
}: Props) {
  const referralLink = buildAffiliateReferralLink(referralOrigin, referralCode)
  const earningsLabel = formatAffiliateEarningsDisplay(referralEarnings)

  return (
    <div className={SETTINGS_V2_STACK} data-testid="settings.affiliate">
      <section className={`${SETTINGS_V2_CARD} space-y-4 p-5`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className={SETTINGS_V2_GROUP_TITLE}>Affiliate program</p>
            <p className="mt-2 text-sm text-gray-400">
              Apply, track status, and manage your referral link.{" "}
              <a
                href="/affiliate/dashboard"
                className="text-blue-300 underline hover:text-blue-200"
              >
                Affiliate dashboard
              </a>
              {" · "}
              <a
                href={AFFILIATE_PAYOUT_ROUTE}
                className="text-blue-300 underline hover:text-blue-200"
              >
                Affiliate payouts
              </a>
            </p>
          </div>
          {(showAffiliateApplyCta || isAffiliatePending) && (
            <button
              type="button"
              onClick={onOpenApplyModal}
              disabled={false}
              className={
                affiliateApplicationLocked
                  ? `${SETTINGS_V2_BTN_SECONDARY} shrink-0`
                  : `${SETTINGS_V2_BTN_PRIMARY} shrink-0`
              }
            >
              {affiliateApplicationLocked
                ? "View application"
                : isAffiliatePending
                  ? "Edit application"
                  : "Apply to be an affiliate"}
            </button>
          )}
        </div>

        {isAffiliatePending ? (
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-sm text-amber-50">
            <p className="font-medium text-white">Application status: pending</p>
            <p className="mt-1 text-amber-100/90">
              We&apos;ll email you at {userEmail ?? "your account email"} when there&apos;s an
              update.
              {!latestApp?.has_edited
                ? " You have one edit available before your application is locked."
                : ""}
            </p>
            {latestApp?.has_edited ? (
              <p className="mt-2 text-xs text-amber-200/90">You have already used your one edit.</p>
            ) : null}
          </div>
        ) : latestApp?.status === "rejected" ? (
          <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-sm text-red-100">
            <p className="font-medium text-white">Application status: rejected</p>
            <p className="mt-1 text-red-100/90">
              Your last application wasn&apos;t approved. You can submit a new one when you&apos;re
              ready.
            </p>
          </div>
        ) : latestApp?.status === "approved" && referralCode ? (
          <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-50">
            <p className="font-medium text-white">Application status: approved</p>
            <p className="mt-1 text-emerald-100/90">
              You&apos;re active as an affiliate. Your code is{" "}
              <span className="font-mono font-semibold text-white">{referralCode}</span>.
            </p>
          </div>
        ) : null}
      </section>

      <AffiliatePayoutSetupCard
        affiliateConnect={affiliateConnect}
        show={showAffiliatePayoutSetup}
        presentation="settings-v2"
      />

      {!referralCode ? (
        <p className="text-sm text-gray-400">
          {isAffiliatePending
            ? "When approved, your referral code and share link will show here."
            : "Submit an application to request access. When approved, your referral code and link will appear here and on the affiliate dashboard."}
        </p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <section className={`${SETTINGS_V2_CARD} p-4`}>
              <p className="text-xs text-gray-400">Referral code</p>
              <p className="mt-1 break-all text-lg font-semibold text-blue-300">{referralCode}</p>
              <button
                type="button"
                className={`${SETTINGS_V2_BTN_SECONDARY} mt-3`}
                onClick={() => void onCopyReferralCode()}
              >
                Copy code
              </button>
            </section>
            <section className={`${SETTINGS_V2_CARD} p-4`}>
              <p className="text-xs text-gray-400">Total referrals</p>
              <p className="mt-1 text-2xl font-bold text-white">{referralCount}</p>
            </section>
          </div>

          <section className={`${SETTINGS_V2_CARD} p-4`}>
            <p className="text-xs text-gray-400">Recorded earnings</p>
            <p className="mt-1 text-2xl font-bold text-emerald-400">{earningsLabel}</p>
            <p className="mt-2 text-xs text-gray-500">
              Earnings reflect recorded affiliate commission in USD. Pending balance and payout
              requests are on{" "}
              <a href={AFFILIATE_PAYOUT_ROUTE} className="text-blue-300 underline">
                Affiliate payouts
              </a>
              .
            </p>
          </section>

          <section className={`${SETTINGS_V2_CARD} space-y-3 p-4`}>
            <p className="text-sm text-gray-400">Referral link</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                value={referralLink}
                readOnly
                className={`${SETTINGS_V2_INPUT} ${SETTINGS_V2_READONLY} min-w-0 flex-1 text-sm`}
              />
              <button
                type="button"
                onClick={() => void onCopyReferralLink()}
                className={`${SETTINGS_V2_BTN_PRIMARY} shrink-0 px-5 py-3`}
              >
                Copy link
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  )
}