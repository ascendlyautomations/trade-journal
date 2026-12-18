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
  SETTINGS_V2_BTN_PRIMARY,
  SETTINGS_V2_BTN_SECONDARY,
  SETTINGS_V2_CARD,
  SETTINGS_V2_GROUP_TITLE,
  SETTINGS_V2_STACK,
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

  return (
    <div className={SETTINGS_V2_STACK} data-testid="settings.membership">
      <section className={`${SETTINGS_V2_CARD} space-y-4 p-5`}>
        <h3 className={SETTINGS_V2_GROUP_TITLE}>Current plan</h3>
        {proPlanDisplay ? (
          <div>
            <p className="text-base font-semibold text-white">{proPlanDisplay.productName}</p>
            {proPlanDisplay.planLabel ? (
              <p className="mt-0.5 text-sm font-medium text-gray-300">
                {proPlanDisplay.planLabel}
              </p>
            ) : null}
            {proPlanDisplay.billedLabel ? (
              <p className="mt-2 text-sm text-gray-400">
                <span className="text-gray-400">Billed: </span>
                {proPlanDisplay.billedLabel}
              </p>
            ) : null}
            <p className="mt-2 text-sm leading-relaxed text-gray-400">
              {TRADETRAXS_PRO_PLAN.description}
            </p>
          </div>
        ) : (
          <div>
            <p className="text-base font-semibold text-white">{TRADETRAXS_FREE_PLAN.name}</p>
            <p className="mt-2 text-sm leading-relaxed text-gray-400">
              {TRADETRAXS_FREE_PLAN.description}
            </p>
          </div>
        )}
      </section>

      <section className={`${SETTINGS_V2_CARD} space-y-3 p-5`}>
        <h3 className={SETTINGS_V2_GROUP_TITLE}>Membership status</h3>
        <div>
          <p className="text-xs text-gray-400">Access</p>
          <p className="mt-1 text-sm text-gray-300">
            Plan: {planHeadline}
            {billingLabel && recognizedPro ? ` · ${billingLabel}` : ""}
          </p>
          <p className="mt-1 text-sm text-gray-300">
            Status: {membershipLifecycleLabel(lifecycle)}
          </p>
          {lifecycleDetail ? (
            <p className="mt-2 text-sm leading-relaxed text-amber-100/90">
              {lifecycleDetail}
            </p>
          ) : null}
          {profile ? (
            <p className="mt-1 text-sm text-gray-300">
              Stripe:{" "}
              {formatMembershipStatusLabel(getMembershipStatus(profile))}
            </p>
          ) : (
            <p className="mt-1 text-sm text-gray-400">Loading membership details…</p>
          )}
        </div>

        {profile && shouldShowTrialInfo(profile) ? (
          <div className="border-t border-white/10 pt-3">
            <p className="text-xs text-gray-400">Trial ends</p>
            <p className="mt-1 text-sm font-medium text-amber-200">
              {formatSubscriptionDateTime(profile.trial_end)}
            </p>
          </div>
        ) : null}

        {profile && shouldShowRenewsOn(profile) ? (
          <div className="border-t border-white/10 pt-3">
            <p className="text-xs text-gray-400">Renews on</p>
            <p className="mt-1 text-sm font-medium text-emerald-200">
              {formatSubscriptionDateTime(profile.current_period_end)}
            </p>
          </div>
        ) : null}

        {profile && shouldShowScheduledCancellation(profile) ? (
          <div className="border-t border-white/10 pt-3">
            <p className="text-xs text-gray-400">Cancellation scheduled</p>
            <p className="mt-1 text-sm font-medium text-red-200">
              {formatScheduledCancellation(profile)}
            </p>
            <p className="mt-1 text-xs text-gray-400">
              You keep Pro access until this date unless you resume the subscription.
            </p>
          </div>
        ) : null}
      </section>

      <section className={`${SETTINGS_V2_CARD} p-5`}>
        {recognizedPro ? (
          <p className="text-sm font-medium text-gray-200">{TRADETRAXS_PRO_FEATURES_HEADING}</p>
        ) : (
          <p className={`${SETTINGS_V2_GROUP_TITLE} mb-3`}>
            {getPlanFeaturesSectionHeading("free")}
          </p>
        )}
        <ul className="mt-3 space-y-2">
          {(recognizedPro ? TRADETRAXS_PRO_PLAN.features : TRADETRAXS_FREE_PLAN.features).map(
            (feature) => (
              <li key={feature} className="flex items-start gap-3 text-sm text-gray-200">
                <span className="mt-0.5 shrink-0 text-emerald-400" aria-hidden>
                  ✓
                </span>
                <span>{feature}</span>
              </li>
            )
          )}
        </ul>
      </section>

      {planAccess === "unknown" ? (
        <EntitlementStatusNotice
          status={entitlementStatus}
          onRetry={() => void onRetryEntitlement()}
        />
      ) : null}

      {planAccess === "free" ? (
        <section className={`${SETTINGS_V2_CARD} space-y-4 p-5`}>
          <div>
            <p className={SETTINGS_V2_GROUP_TITLE}>{TRADETRAXS_PRO_PLAN.name}</p>
            <p className="mt-2 text-sm leading-relaxed text-gray-300">
              {TRADETRAXS_PRO_PLAN.description}
            </p>
          </div>
          <TraxProSelectedPlanPrice interval={upgradeBillingInterval} className="text-white" />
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

      {management.showAppleBilling ? (
        <section className={`${SETTINGS_V2_CARD} p-5`}>
          <p className="text-sm font-medium text-white">Managed by the App Store</p>
          <p className="mt-2 text-sm leading-relaxed text-gray-300">
            This TraxPro subscription renews through Apple. On your iPhone, open Settings, tap
            your name, then Subscriptions.
          </p>
        </section>
      ) : null}

      {management.showGrantedMessaging ? (
        <section className={`${SETTINGS_V2_CARD} p-5`}>
          <p className="text-sm leading-relaxed text-gray-300">
            TraxPro is included on this account. There is no separate subscription to manage here.
          </p>
        </section>
      ) : null}

      {management.showStripePortal ? (
        <section className={`${SETTINGS_V2_CARD} space-y-3 p-5`}>
          <button
            type="button"
            onClick={() => void onOpenStripePortal()}
            disabled={manageLoading}
            className={`${SETTINGS_V2_BTN_SECONDARY} w-full py-3 font-semibold disabled:cursor-not-allowed disabled:opacity-60`}
          >
            {manageLoading
              ? "Opening…"
              : lifecycle === "payment_problem"
                ? "Fix payment in Stripe"
                : "Manage TraxPro billing"}
          </button>
          <p className="text-center text-xs text-gray-400">
            Plan changes, payment methods, and cancellation are handled in the Stripe Customer Portal.
          </p>
        </section>
      ) : null}
    </div>
  )
}