"use client"

import type { ReactNode } from "react"
import EntitlementStatusNotice from "@/app/components/monetization/EntitlementStatusNotice"
import TraxProBillingIntervalPicker from "@/app/components/TraxProBillingIntervalPicker"
import TraxProSelectedPlanPrice from "@/app/components/TraxProSelectedPlanPrice"
import type {
  BillingEntitlementStatus,
  BillingProvider,
  ClientProAccess,
} from "@/lib/billingEntitlement"
import {
  formatMembershipStatusLabel,
  formatScheduledCancellation,
  formatSubscriptionDateTime,
  getMembershipStatus,
  shouldShowScheduledCancellation,
  shouldShowTrialInfo,
} from "@/lib/getMembershipStatus"
import {
  membershipLifecycleDetail,
  membershipLifecycleLabel,
  resolveMembershipLifecycleState,
} from "@/lib/membershipLifecycle"
import {
  membershipManagementVisibility,
  membershipPlanHeadline,
  shouldShowRenewsOn,
} from "@/lib/settings/membershipBillingPresentation"
import type { TraxProSubscriptionDisplay } from "@/lib/traxProBillingPlans"
import {
  TRADETRAXS_FREE_PLAN,
  TRADETRAXS_PRO_PLAN,
  TRADETRAXS_PRO_FEATURES_HEADING,
  getPlanFeaturesSectionHeading,
} from "@/lib/tradeTraxsPlans"
import type { TraxProBillingIntervalId } from "@/lib/traxProBillingPlans"
import {
  SETTINGS_V2_BODY,
  SETTINGS_V2_BODY_MUTED,
  SETTINGS_V2_BTN_PRIMARY,
  SETTINGS_V2_BTN_SECONDARY,
  SETTINGS_V2_CARD,
  SETTINGS_V2_CARD_PAD_COMPACT,
  SETTINGS_V2_PROFILE_CARD,
  SETTINGS_V2_PROFILE_COLUMNS,
  SETTINGS_V2_PROFILE_COLUMNS_FLUSH,
  SETTINGS_V2_PROFILE_FORM,
  SETTINGS_V2_PROFILE_INLINE_ACTIONS,
  SETTINGS_V2_PROFILE_PANEL_SECTION,
  SETTINGS_V2_PROFILE_SECTION_HEADING,
  SETTINGS_V2_STATUS_NEGATIVE,
  SETTINGS_V2_STATUS_POSITIVE,
  SETTINGS_V2_STATUS_WARNING,
} from "@/app/components/settings/settingsV2Chrome"

type PurchaseCopy = {
  buttonTitle: string
  purchaseDisabled: boolean
}

type Props = {
  profile: Record<string, unknown> | null
  planAccess: ClientProAccess
  billingProvider: BillingProvider
  billingLabel: string | null
  appleSubscriptionLive: boolean
  hasStripeCustomerId: boolean
  proPlanDisplay: TraxProSubscriptionDisplay | null
  entitlementStatus: BillingEntitlementStatus
  onRetryEntitlement: () => void
  upgradeBillingInterval: TraxProBillingIntervalId
  onUpgradeBillingIntervalChange: (interval: TraxProBillingIntervalId) => void
  checkoutLoading: boolean
  purchase: PurchaseCopy
  onStartCheckout: () => void
  manageLoading: boolean
  onOpenStripePortal: () => void
}

function MembershipDetailRow({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div className="tt-settings-v2-membership-detail-row">
      <p className={`${SETTINGS_V2_BODY_MUTED} text-xs`}>{label}</p>
      <p className={`${SETTINGS_V2_BODY} mt-0.5 text-sm font-medium`}>{children}</p>
    </div>
  )
}

export default function SettingsMembershipWorkspace({
  profile,
  planAccess,
  billingProvider,
  billingLabel,
  appleSubscriptionLive,
  hasStripeCustomerId,
  proPlanDisplay,
  entitlementStatus,
  onRetryEntitlement,
  upgradeBillingInterval,
  onUpgradeBillingIntervalChange,
  checkoutLoading,
  purchase,
  onStartCheckout,
  manageLoading,
  onOpenStripePortal,
}: Props) {
  const recognizedPro = planAccess === "pro"
  const planHeadline = membershipPlanHeadline(planAccess)
  const lifecycle = resolveMembershipLifecycleState({
    planAccess,
    profile: profile as Record<string, unknown> | null,
  })
  const lifecycleDetail = membershipLifecycleDetail(lifecycle)
  const management = membershipManagementVisibility({
    recognizedPro,
    billingProvider: recognizedPro ? billingProvider : "unknown",
    planAccess,
    hasStripeCustomerId,
    appleSubscriptionLive,
  })

  const features = recognizedPro
    ? TRADETRAXS_PRO_PLAN.features
    : TRADETRAXS_FREE_PLAN.features

  const featuresHeading = recognizedPro
    ? TRADETRAXS_PRO_FEATURES_HEADING
    : getPlanFeaturesSectionHeading("free")

  const shell = `${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD_COMPACT} ${SETTINGS_V2_PROFILE_CARD} ${SETTINGS_V2_PROFILE_FORM}`

  return (
    <article className={shell} data-testid="settings.membership">
      {planAccess === "unknown" ? (
        <EntitlementStatusNotice
          status={entitlementStatus}
          onRetry={() => void onRetryEntitlement()}
        />
      ) : null}

      <div
        className={`${SETTINGS_V2_PROFILE_COLUMNS} ${SETTINGS_V2_PROFILE_COLUMNS_FLUSH}`}
      >
        <div className="min-w-0">
          <h3 className={SETTINGS_V2_PROFILE_SECTION_HEADING}>Membership</h3>
          <div className="tt-settings-v2-membership-details">
            {proPlanDisplay ? (
              <MembershipDetailRow label="Product">
                {proPlanDisplay.productName}
                {proPlanDisplay.planLabel ? ` · ${proPlanDisplay.planLabel}` : ""}
              </MembershipDetailRow>
            ) : (
              <MembershipDetailRow label="Product">
                {TRADETRAXS_FREE_PLAN.name}
              </MembershipDetailRow>
            )}
            <MembershipDetailRow label="Access">{planHeadline}</MembershipDetailRow>
            {billingLabel && recognizedPro ? (
              <MembershipDetailRow label="Billing">{billingLabel}</MembershipDetailRow>
            ) : null}
            {proPlanDisplay?.billedLabel ? (
              <MembershipDetailRow label="Interval">
                {proPlanDisplay.billedLabel}
              </MembershipDetailRow>
            ) : null}
            <MembershipDetailRow label="Lifecycle">
              {membershipLifecycleLabel(lifecycle)}
            </MembershipDetailRow>
            {lifecycleDetail ? (
              <p className={`${SETTINGS_V2_BODY} mt-1 text-sm ${SETTINGS_V2_STATUS_WARNING}`}>
                {lifecycleDetail}
              </p>
            ) : null}
            {profile ? (
              <MembershipDetailRow label="Stripe status">
                {formatMembershipStatusLabel(getMembershipStatus(profile))}
              </MembershipDetailRow>
            ) : (
              <MembershipDetailRow label="Stripe status">
                <span className={SETTINGS_V2_BODY_MUTED}>Loading…</span>
              </MembershipDetailRow>
            )}
            {profile && shouldShowTrialInfo(profile) ? (
              <MembershipDetailRow label="Trial ends">
                <span className={SETTINGS_V2_STATUS_WARNING}>
                  {formatSubscriptionDateTime(profile.trial_end)}
                </span>
              </MembershipDetailRow>
            ) : null}
            {profile && shouldShowRenewsOn(profile) ? (
              <MembershipDetailRow label="Renews on">
                <span className={SETTINGS_V2_STATUS_POSITIVE}>
                  {formatSubscriptionDateTime(profile.current_period_end)}
                </span>
              </MembershipDetailRow>
            ) : null}
            {profile && shouldShowScheduledCancellation(profile) ? (
              <MembershipDetailRow label="Access until">
                <span className={SETTINGS_V2_STATUS_NEGATIVE}>
                  {formatScheduledCancellation(profile)}
                </span>
              </MembershipDetailRow>
            ) : null}
          </div>
        </div>

        <div className="min-w-0">
          <h3 className={SETTINGS_V2_PROFILE_SECTION_HEADING}>{featuresHeading}</h3>
          <ul className="tt-settings-v2-membership-features">
            {features.map((feature) => (
              <li key={feature} className={`text-sm ${SETTINGS_V2_BODY}`}>
                <span className={`${SETTINGS_V2_STATUS_POSITIVE} mr-2`} aria-hidden>
                  ✓
                </span>
                {feature}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {planAccess === "free" ? (
        <section className={SETTINGS_V2_PROFILE_PANEL_SECTION}>
          <h3 className={SETTINGS_V2_PROFILE_SECTION_HEADING}>
            {TRADETRAXS_PRO_PLAN.name}
          </h3>
          <div className="tt-settings-v2-membership-upgrade">
            <TraxProSelectedPlanPrice
              interval={upgradeBillingInterval}
              className={`${SETTINGS_V2_BODY} text-sm font-semibold`}
            />
            <TraxProBillingIntervalPicker
              value={upgradeBillingInterval}
              onChange={onUpgradeBillingIntervalChange}
              disabled={checkoutLoading}
              name="settings-upgrade-billing"
            />
          </div>
          <div className={SETTINGS_V2_PROFILE_INLINE_ACTIONS}>
            <button
              type="button"
              onClick={() => void onStartCheckout()}
              disabled={checkoutLoading || purchase.purchaseDisabled}
              className={`${SETTINGS_V2_BTN_PRIMARY} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {checkoutLoading ? "Redirecting…" : purchase.buttonTitle}
            </button>
          </div>
        </section>
      ) : null}

      {management.showAppleBilling ? (
        <section className={SETTINGS_V2_PROFILE_PANEL_SECTION}>
          <h3 className={SETTINGS_V2_PROFILE_SECTION_HEADING}>App Store billing</h3>
          <p className={`${SETTINGS_V2_BODY_MUTED} text-sm`}>
            This TraxPro subscription renews through Apple. On your iPhone, open Settings → your
            name → Subscriptions.
          </p>
        </section>
      ) : null}

      {management.showGrantedMessaging ? (
        <section className={SETTINGS_V2_PROFILE_PANEL_SECTION}>
          <p className={`${SETTINGS_V2_BODY_MUTED} text-sm`}>
            TraxPro is included on this account. There is no separate subscription to manage here.
          </p>
        </section>
      ) : null}

      {management.showStripePortal ? (
        <section className={SETTINGS_V2_PROFILE_PANEL_SECTION}>
          <h3 className={SETTINGS_V2_PROFILE_SECTION_HEADING}>Subscription management</h3>
          <p className={`${SETTINGS_V2_BODY_MUTED} mb-2 text-sm`}>
            Plan changes, payment methods, and cancellation are handled in the Stripe Customer
            Portal.
          </p>
          <div className={SETTINGS_V2_PROFILE_INLINE_ACTIONS}>
            <button
              type="button"
              onClick={() => void onOpenStripePortal()}
              disabled={manageLoading}
              className={`${SETTINGS_V2_BTN_SECONDARY} disabled:cursor-not-allowed disabled:opacity-60`}
            >
              {manageLoading
                ? "Opening…"
                : lifecycle === "payment_problem"
                  ? "Fix payment in Stripe"
                  : "Manage TraxPro billing"}
            </button>
          </div>
        </section>
      ) : null}
    </article>
  )
}