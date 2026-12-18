"use client"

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
  SETTINGS_V2_CARD_PAD,
  SETTINGS_V2_FORM_STACK_WIDE,
  SETTINGS_V2_GROUP_TITLE,
  SETTINGS_V2_STACK,
  SETTINGS_V2_STATUS_NEGATIVE,
  SETTINGS_V2_STATUS_POSITIVE,
  SETTINGS_V2_STATUS_WARNING,
  SETTINGS_V2_SUBDIVIDER,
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

  return (
    <div
      className={`${SETTINGS_V2_STACK} ${SETTINGS_V2_FORM_STACK_WIDE}`}
      data-testid="settings.membership"
    >
      <div className="tt-settings-v2-membership-layout">
        <section className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD} space-y-4`}>
          <h3 className={SETTINGS_V2_GROUP_TITLE}>Plan &amp; status</h3>
          {proPlanDisplay ? (
            <div>
              <p className={`${SETTINGS_V2_BODY} font-semibold`}>
                {proPlanDisplay.productName}
              </p>
              {proPlanDisplay.planLabel ? (
                <p className={`${SETTINGS_V2_BODY_MUTED} mt-0.5 font-medium`}>
                  {proPlanDisplay.planLabel}
                </p>
              ) : null}
              {proPlanDisplay.billedLabel ? (
                <p className={`${SETTINGS_V2_BODY_MUTED} mt-2 text-sm`}>
                  Billed: {proPlanDisplay.billedLabel}
                </p>
              ) : null}
            </div>
          ) : (
            <div>
              <p className={`${SETTINGS_V2_BODY} font-semibold`}>
                {TRADETRAXS_FREE_PLAN.name}
              </p>
              <p className={`${SETTINGS_V2_BODY_MUTED} mt-2 text-sm`}>
                {TRADETRAXS_FREE_PLAN.description}
              </p>
            </div>
          )}

          <div className={SETTINGS_V2_SUBDIVIDER}>
            <p className={`${SETTINGS_V2_BODY_MUTED} text-xs uppercase tracking-wide`}>
              Access
            </p>
            <p className={`${SETTINGS_V2_BODY} mt-1 text-sm`}>
              Plan: {planHeadline}
              {billingLabel && recognizedPro ? ` · ${billingLabel}` : ""}
            </p>
            {profile ? (
              <p className={`${SETTINGS_V2_BODY} mt-1 text-sm`}>
                Membership: {formatMembershipStatusLabel(getMembershipStatus(profile))}
              </p>
            ) : (
              <p className={`${SETTINGS_V2_BODY_MUTED} mt-1 text-sm`}>
                Loading membership details…
              </p>
            )}
          </div>

          {profile && shouldShowTrialInfo(profile) ? (
            <section className={SETTINGS_V2_SUBDIVIDER}>
              <p className={`${SETTINGS_V2_BODY_MUTED} text-xs`}>Trial ends</p>
              <p className={`${SETTINGS_V2_STATUS_WARNING} mt-1 text-sm font-medium`}>
                {formatSubscriptionDateTime(profile.trial_end)}
              </p>
            </section>
          ) : null}

          {profile && shouldShowRenewsOn(profile) ? (
            <section className={SETTINGS_V2_SUBDIVIDER}>
              <p className={`${SETTINGS_V2_BODY_MUTED} text-xs`}>Renews on</p>
              <p className={`${SETTINGS_V2_STATUS_POSITIVE} mt-1 text-sm font-medium`}>
                {formatSubscriptionDateTime(profile.current_period_end)}
              </p>
            </section>
          ) : null}

          {profile && shouldShowScheduledCancellation(profile) ? (
            <section className={SETTINGS_V2_SUBDIVIDER}>
              <p className={`${SETTINGS_V2_BODY_MUTED} text-xs`}>Cancellation scheduled</p>
              <p className={`${SETTINGS_V2_STATUS_NEGATIVE} mt-1 text-sm font-medium`}>
                {formatScheduledCancellation(profile)}
              </p>
              <p className={`${SETTINGS_V2_BODY_MUTED} mt-1 text-xs`}>
                You keep Pro access until this date unless you resume the subscription.
              </p>
            </section>
          ) : null}
        </section>

        <section className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD}`}>
          <p className={SETTINGS_V2_GROUP_TITLE}>
            {recognizedPro
              ? TRADETRAXS_PRO_FEATURES_HEADING
              : getPlanFeaturesSectionHeading("free")}
          </p>
          <ul className="mt-3 space-y-2">
            {features.map((feature) => (
              <li key={feature} className={`flex items-start gap-3 text-sm ${SETTINGS_V2_BODY}`}>
                <span className={`${SETTINGS_V2_STATUS_POSITIVE} mt-0.5 shrink-0`} aria-hidden>
                  ✓
                </span>
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </section>

        {planAccess === "unknown" ? (
          <div className="tt-settings-v2-membership-layout__span-full">
            <EntitlementStatusNotice
              status={entitlementStatus}
              onRetry={() => void onRetryEntitlement()}
            />
          </div>
        ) : null}

        {planAccess === "free" ? (
          <section
            className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD} space-y-4 lg:sticky lg:top-[calc(var(--app-header-offset,0px)+1rem)]`}
          >
            <p className={SETTINGS_V2_GROUP_TITLE}>{TRADETRAXS_PRO_PLAN.name}</p>
            <p className={`${SETTINGS_V2_BODY_MUTED} text-sm`}>
              {TRADETRAXS_PRO_PLAN.description}
            </p>
            <TraxProSelectedPlanPrice
              interval={upgradeBillingInterval}
              className={SETTINGS_V2_BODY}
            />
            <TraxProBillingIntervalPicker
              value={upgradeBillingInterval}
              onChange={onUpgradeBillingIntervalChange}
              disabled={checkoutLoading}
              name="settings-upgrade-billing"
            />
            <button
              type="button"
              onClick={() => void onStartCheckout()}
              disabled={checkoutLoading || purchase.purchaseDisabled}
              className={`${SETTINGS_V2_BTN_PRIMARY} w-full py-3 font-semibold disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {checkoutLoading ? "Redirecting…" : purchase.buttonTitle}
            </button>
          </section>
        ) : null}
      </div>

      {management.showAppleBilling ? (
        <section className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD}`}>
          <p className={`${SETTINGS_V2_BODY} text-sm font-medium`}>Managed by the App Store</p>
          <p className={`${SETTINGS_V2_BODY_MUTED} mt-2 text-sm`}>
            This TraxPro subscription renews through Apple. On your iPhone, open Settings, tap your
            name, then Subscriptions.
          </p>
        </section>
      ) : null}

      {management.showGrantedMessaging ? (
        <section className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD}`}>
          <p className={`${SETTINGS_V2_BODY_MUTED} text-sm`}>
            TraxPro is included on this account. There is no separate subscription to manage here.
          </p>
        </section>
      ) : null}

      {management.showStripePortal ? (
        <section className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD} space-y-3`}>
          <button
            type="button"
            onClick={() => void onOpenStripePortal()}
            disabled={manageLoading}
            className={`${SETTINGS_V2_BTN_SECONDARY} w-full py-3 font-semibold disabled:cursor-not-allowed disabled:opacity-60`}
          >
            {manageLoading ? "Opening…" : "Manage subscription"}
          </button>
          <p className={`${SETTINGS_V2_BODY_MUTED} text-center text-xs`}>
            Stripe subscription changes and cancellation are handled in the Stripe Customer Portal.
          </p>
        </section>
      ) : null}
    </div>
  )
}