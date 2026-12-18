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
  SETTINGS_V2_BODY,
  SETTINGS_V2_BODY_MUTED,
  SETTINGS_V2_BTN_PRIMARY,
  SETTINGS_V2_BTN_SECONDARY,
  SETTINGS_V2_CALLOUT,
  SETTINGS_V2_CALLOUT_NEGATIVE,
  SETTINGS_V2_CALLOUT_WARNING,
  SETTINGS_V2_CARD,
  SETTINGS_V2_CARD_PAD,
  SETTINGS_V2_GROUP_DESC,
  SETTINGS_V2_PAGE_GRID,
  SETTINGS_V2_PAGE_GRID_2,
  SETTINGS_V2_PAGE_STACK,
  SETTINGS_V2_INPUT,
  SETTINGS_V2_LINK,
  SETTINGS_V2_READONLY,
  SETTINGS_V2_STATUS_POSITIVE,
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
    <div className={SETTINGS_V2_PAGE_STACK} data-testid="settings.affiliate">
      <section className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD} space-y-4`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className={SETTINGS_V2_GROUP_DESC}>
              Apply, track status, and manage your referral link.{" "}
              <a href="/affiliate/dashboard" className={SETTINGS_V2_LINK}>
                Affiliate dashboard
              </a>
              {" · "}
              <a href={AFFILIATE_PAYOUT_ROUTE} className={SETTINGS_V2_LINK}>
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
          <div className={`${SETTINGS_V2_CALLOUT} ${SETTINGS_V2_CALLOUT_WARNING}`}>
            <p className={`${SETTINGS_V2_BODY} font-medium`}>Application status: pending</p>
            <p className={`${SETTINGS_V2_BODY_MUTED} mt-1`}>
              We&apos;ll email you at {userEmail ?? "your account email"} when there&apos;s an
              update.
              {!latestApp?.has_edited
                ? " You have one edit available before your application is locked."
                : ""}
            </p>
            {latestApp?.has_edited ? (
              <p className={`${SETTINGS_V2_BODY_MUTED} mt-2 text-xs`}>
                You have already used your one edit.
              </p>
            ) : null}
          </div>
        ) : latestApp?.status === "rejected" ? (
          <div className={`${SETTINGS_V2_CALLOUT} ${SETTINGS_V2_CALLOUT_NEGATIVE}`}>
            <p className={`${SETTINGS_V2_BODY} font-medium`}>Application status: rejected</p>
            <p className={`${SETTINGS_V2_BODY_MUTED} mt-1`}>
              Your last application wasn&apos;t approved. You can submit a new one when you&apos;re
              ready.
            </p>
          </div>
        ) : latestApp?.status === "approved" && referralCode ? (
          <div className={`${SETTINGS_V2_CALLOUT} border-[color:color-mix(in_srgb,var(--tt-positive)_40%,var(--tt-border))] bg-[var(--tt-positive-soft)]`}>
            <p className={`${SETTINGS_V2_BODY} font-medium`}>Application status: approved</p>
            <p className={`${SETTINGS_V2_BODY_MUTED} mt-1`}>
              You&apos;re active as an affiliate. Your code is{" "}
              <span className={`font-mono font-semibold ${SETTINGS_V2_BODY}`}>{referralCode}</span>.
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
        <p className={`text-sm ${SETTINGS_V2_BODY_MUTED}`}>
          {isAffiliatePending
            ? "When approved, your referral code and share link will show here."
            : "Submit an application to request access. When approved, your referral code and link will appear here and on the affiliate dashboard."}
        </p>
      ) : (
        <>
          <div className={`${SETTINGS_V2_PAGE_GRID} ${SETTINGS_V2_PAGE_GRID_2}`}>
            <section className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD}`}>
              <p className={`text-xs ${SETTINGS_V2_BODY_MUTED}`}>Referral code</p>
              <p className={`mt-1 break-all text-lg font-semibold ${SETTINGS_V2_LINK}`}>
                {referralCode}
              </p>
              <button
                type="button"
                className={`${SETTINGS_V2_BTN_SECONDARY} mt-3`}
                onClick={() => void onCopyReferralCode()}
              >
                Copy code
              </button>
            </section>
            <section className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD}`}>
              <p className={`text-xs ${SETTINGS_V2_BODY_MUTED}`}>Total referrals</p>
              <p className={`mt-1 text-2xl font-bold ${SETTINGS_V2_BODY}`}>{referralCount}</p>
            </section>
          </div>

          <div className={`${SETTINGS_V2_PAGE_GRID} ${SETTINGS_V2_PAGE_GRID_2}`}>
            <section className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD}`}>
              <p className={`text-xs ${SETTINGS_V2_BODY_MUTED}`}>Recorded earnings</p>
              <p className={`mt-1 text-2xl font-bold ${SETTINGS_V2_STATUS_POSITIVE}`}>
                {earningsLabel}
              </p>
              <p className={`mt-2 text-xs ${SETTINGS_V2_BODY_MUTED}`}>
                Earnings reflect recorded affiliate commission in USD. Pending balance and payout
                requests are on{" "}
                <a href={AFFILIATE_PAYOUT_ROUTE} className={SETTINGS_V2_LINK}>
                  Affiliate payouts
                </a>
                .
              </p>
            </section>

            <section className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD} space-y-3`}>
              <p className={`text-sm ${SETTINGS_V2_BODY_MUTED}`}>Referral link</p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={referralLink}
                  readOnly
                  className={`${SETTINGS_V2_INPUT} ${SETTINGS_V2_READONLY} min-w-[12rem] max-w-xl flex-1 text-sm`}
                />
                <button
                  type="button"
                  onClick={() => void onCopyReferralLink()}
                  className={`${SETTINGS_V2_BTN_PRIMARY} shrink-0 px-5 py-2.5`}
                >
                  Copy link
                </button>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  )
}