"use client"

import AffiliatePayoutSetupCard from "@/app/components/AffiliatePayoutSetupCard"
import SettingsV2SettingRow from "@/app/components/settings/SettingsV2SettingRow"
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
  SETTINGS_V2_CARD_PAD_COMPACT,
  SETTINGS_V2_EMPTY,
  SETTINGS_V2_LINK,
  SETTINGS_V2_PROFILE_CARD,
  SETTINGS_V2_PROFILE_FORM,
  SETTINGS_V2_PROFILE_INPUT,
  SETTINGS_V2_PROFILE_PANEL_SECTION,
  SETTINGS_V2_PROFILE_SECTION_HEADING,
  SETTINGS_V2_READONLY,
  SETTINGS_V2_STATUS_POSITIVE,
  SETTINGS_V2_INPUT,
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
  const shell = `${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD_COMPACT} ${SETTINGS_V2_PROFILE_CARD} ${SETTINGS_V2_PROFILE_FORM}`

  const applyLabel = affiliateApplicationLocked
    ? "View application"
    : isAffiliatePending
      ? "Edit application"
      : "Apply to be an affiliate"

  return (
    <article className={shell} data-testid="settings.affiliate">
      {(showAffiliateApplyCta || isAffiliatePending) && (
        <SettingsV2SettingRow
          title="Affiliate application"
          description={
            isAffiliatePending
              ? `Pending · ${userEmail ?? "your account email"}`
              : latestApp?.status === "rejected"
                ? "Last application was not approved"
                : undefined
          }
        >
          <button
            type="button"
            onClick={onOpenApplyModal}
            className={
              affiliateApplicationLocked
                ? SETTINGS_V2_BTN_SECONDARY
                : SETTINGS_V2_BTN_PRIMARY
            }
          >
            {applyLabel}
          </button>
        </SettingsV2SettingRow>
      )}

      {isAffiliatePending ? (
        <div className={`${SETTINGS_V2_CALLOUT} ${SETTINGS_V2_CALLOUT_WARNING} mt-3`}>
          <p className={`${SETTINGS_V2_BODY} text-sm font-medium`}>Application pending</p>
          {!latestApp?.has_edited ? (
            <p className={`${SETTINGS_V2_BODY_MUTED} mt-1 text-xs`}>
              One edit is available before your application locks.
            </p>
          ) : (
            <p className={`${SETTINGS_V2_BODY_MUTED} mt-1 text-xs`}>
              You have used your one edit.
            </p>
          )}
        </div>
      ) : latestApp?.status === "rejected" ? (
        <div className={`${SETTINGS_V2_CALLOUT} ${SETTINGS_V2_CALLOUT_NEGATIVE} mt-3`}>
          <p className={`${SETTINGS_V2_BODY} text-sm font-medium`}>Application not approved</p>
          <p className={`${SETTINGS_V2_BODY_MUTED} mt-1 text-xs`}>
            You can submit a new application when you are ready.
          </p>
        </div>
      ) : null}

      {!referralCode ? (
        <p className={`${SETTINGS_V2_EMPTY} mt-4 text-sm`}>
          {isAffiliatePending
            ? "When approved, your referral code and link will appear here."
            : "Apply to request affiliate access. After approval, your code and link will show here."}
        </p>
      ) : (
        <>
          <div className="tt-settings-v2-affiliate-metrics">
            <div className="tt-settings-v2-affiliate-metric">
              <p className={SETTINGS_V2_BODY_MUTED}>Total referrals</p>
              <p className={`tt-settings-v2-affiliate-metric__value ${SETTINGS_V2_BODY}`}>
                {referralCount}
              </p>
            </div>
            <div className="tt-settings-v2-affiliate-metric">
              <p className={SETTINGS_V2_BODY_MUTED}>Recorded earnings</p>
              <p
                className={`tt-settings-v2-affiliate-metric__value ${SETTINGS_V2_STATUS_POSITIVE}`}
              >
                {earningsLabel}
              </p>
            </div>
          </div>

          <section className={SETTINGS_V2_PROFILE_PANEL_SECTION}>
            <h3 className={SETTINGS_V2_PROFILE_SECTION_HEADING}>Share tools</h3>
            <div className="tt-settings-v2-affiliate-share-stack">
              <SettingsV2SettingRow title="Referral code">
                <div className="tt-settings-v2-affiliate-copy-row">
                  <span
                    className={`${SETTINGS_V2_INPUT} ${SETTINGS_V2_PROFILE_INPUT} ${SETTINGS_V2_READONLY} tt-settings-v2-affiliate-copy-row__value font-mono text-sm`}
                  >
                    {referralCode}
                  </span>
                  <button
                    type="button"
                    className={SETTINGS_V2_BTN_SECONDARY}
                    onClick={() => void onCopyReferralCode()}
                  >
                    Copy
                  </button>
                </div>
              </SettingsV2SettingRow>
              <SettingsV2SettingRow title="Referral link">
                <div className="tt-settings-v2-affiliate-copy-row">
                  <input
                    value={referralLink}
                    readOnly
                    aria-label="Referral link"
                    className={`${SETTINGS_V2_INPUT} ${SETTINGS_V2_PROFILE_INPUT} ${SETTINGS_V2_READONLY} tt-settings-v2-affiliate-copy-row__value text-sm`}
                  />
                  <button
                    type="button"
                    className={SETTINGS_V2_BTN_SECONDARY}
                    onClick={() => void onCopyReferralLink()}
                  >
                    Copy
                  </button>
                </div>
              </SettingsV2SettingRow>
            </div>
          </section>
        </>
      )}

      {referralCode ? (
        <section className={SETTINGS_V2_PROFILE_PANEL_SECTION}>
          <h3 className={SETTINGS_V2_PROFILE_SECTION_HEADING}>Payouts &amp; activity</h3>
          <div className="tt-settings-v2-affiliate-activity-links">
            <a href={AFFILIATE_PAYOUT_ROUTE} className={SETTINGS_V2_LINK}>
              Affiliate payouts
            </a>
            <span className={SETTINGS_V2_BODY_MUTED} aria-hidden>
              ·
            </span>
            <a href="/affiliate/dashboard" className={SETTINGS_V2_LINK}>
              Full dashboard &amp; referral history
            </a>
          </div>
          <AffiliatePayoutSetupCard
            affiliateConnect={affiliateConnect}
            show={showAffiliatePayoutSetup}
            presentation="settings-v2-embedded"
          />
        </section>
      ) : showAffiliatePayoutSetup ? (
        <AffiliatePayoutSetupCard
          affiliateConnect={affiliateConnect}
          show={showAffiliatePayoutSetup}
          presentation="settings-v2-embedded"
        />
      ) : null}
    </article>
  )
}