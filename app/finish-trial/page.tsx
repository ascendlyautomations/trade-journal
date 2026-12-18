"use client"

import "../utilityDesktopTheme.css"
import { useEffect, useState } from "react"
import { useBillingEntitlement } from "@/app/components/monetization/BillingEntitlementProvider"
import EntitlementStatusNotice from "@/app/components/monetization/EntitlementStatusNotice"
import { clientCheckoutBlockReason } from "@/lib/billingEntitlement"
import { useRouter } from "next/navigation"
import { Button } from "@/app/components/ui"
import { useUserProfile } from "@/lib/useUserProfile"
import { supabase } from "@/lib/supabaseClient"
import { markProfileUseFreeTier } from "@/lib/markFreeTierSignup"
import { startTraxProCheckout } from "@/lib/startTraxProCheckout"
import { isEarlyAccessActive } from "@/lib/earlyAccess"
import {
  isSubscriptionGateSuspended,
  needsSubscriptionCheckout,
  resolvePostAuthAppPath,
} from "@/lib/subscriptionAccess"
import { profileHasUsedCheckoutTrial } from "@/lib/checkoutTrial"
import { useTraxProPurchaseCopy } from "@/lib/traxProPriceCatalogClient"
import { TRADETRAXS_PRO_PLAN } from "@/lib/tradeTraxsPlans"
import TraxProBillingIntervalPicker from "@/app/components/TraxProBillingIntervalPicker"
import {
  TRAXPRO_DEFAULT_BILLING_INTERVAL,
  type TraxProBillingIntervalId,
} from "@/lib/traxProBillingPlans"
import { setCheckoutBillingInterval } from "@/lib/signupFlow"
import {
  buildCreatorRedeemPath,
  buildCreatorSignupPath,
  getPendingCreatorCode,
} from "@/lib/creatorAccess"
import { LOADING_COPY } from "@/lib/loadingCopy"
import { toUserFacingErrorMessage } from "@/lib/userFacingError"
import {
  AUTH_FLOW_PAGE_CENTER_CLASS,
  AUTH_FLOW_PAGE_SHELL_CLASS,
} from "@/lib/authenticatedFlowPageShell"
import {
  AUTH_UTILITY_CARD_CLASS,
  AUTH_UTILITY_MUTED_TEXT_CLASS,
  AUTH_UTILITY_POSITIVE_CLASS,
  AUTH_UTILITY_TITLE_CLASS,
  AUTH_UTILITY_BODY_CLASS,
  AUTH_UTILITY_NEGATIVE_CLASS,
} from "@/lib/authenticatedUtilityPageShell"

export default function FinishTrialPage() {
  const router = useRouter()
  const { user, profile, loading, membershipReconciling, refreshProfile } =
    useUserProfile()
  const billing = useBillingEntitlement()
  const purchase = useTraxProPurchaseCopy(!profileHasUsedCheckoutTrial(profile))
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [continueLoading, setContinueLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (billing.status === "ready" && billing.snapshot?.traxProActive) {
      router.replace("/dashboard")
    }
  }, [billing.status, billing.snapshot?.traxProActive, router])

  const [billingInterval, setBillingInterval] = useState<TraxProBillingIntervalId>(
    TRAXPRO_DEFAULT_BILLING_INTERVAL
  )

  useEffect(() => {
    if (loading) return
    if (!user) {
      const pendingCreatorCode = getPendingCreatorCode()
      router.replace(
        pendingCreatorCode
          ? buildCreatorSignupPath(pendingCreatorCode)
          : "/login?tab=signup"
      )
      return
    }
    if (isSubscriptionGateSuspended(user.id, { membershipReconciling })) {
      router.replace("/dashboard")
      return
    }
    if (!profile) return

    if (isEarlyAccessActive(profile)) {
      router.replace("/dashboard")
      return
    }

    const pendingCreatorCode = getPendingCreatorCode()
    if (pendingCreatorCode) {
      router.replace(buildCreatorRedeemPath(pendingCreatorCode))
      return
    }

    router.replace(resolvePostAuthAppPath(profile))
  }, [loading, user, profile, router, membershipReconciling])

  async function handleStartTrial() {
    const block = clientCheckoutBlockReason({
      signedIn: Boolean(user?.id),
      status: billing.status,
      traxProActive: billing.snapshot?.traxProActive ?? null,
    })
    if (block) {
      setError(block)
      return
    }
    setCheckoutLoading(true)
    setError(null)
    setCheckoutBillingInterval(billingInterval)
    try {
      const url = await startTraxProCheckout({ billingInterval })
      window.location.href = url
    } catch (err) {
      console.error("[finish-trial] checkout failed", err)
      setError(
        toUserFacingErrorMessage(err, "Checkout failed. Please try again.")
      )
      setCheckoutLoading(false)
    }
  }

  async function handleContinueFree() {
    if (!user?.id || continueLoading || checkoutLoading) return
    setContinueLoading(true)
    setError(null)
    try {
      const result = await markProfileUseFreeTier(supabase, user.id)
      if (!result.ok) {
        setError(
          result.error ?? "Could not continue on Free. Please try again."
        )
        setContinueLoading(false)
        return
      }
      await refreshProfile()
      router.replace("/dashboard")
    } catch (err) {
      console.error("[finish-trial] continue free failed", err)
      setError(toUserFacingErrorMessage(err))
      setContinueLoading(false)
    }
  }

  if (loading || !user || !profile || !needsSubscriptionCheckout(profile)) {
    return (
      <div className={`tt-phase4-dark ${AUTH_FLOW_PAGE_SHELL_CLASS} ${AUTH_FLOW_PAGE_CENTER_CLASS}`}>
        <p className={AUTH_UTILITY_MUTED_TEXT_CLASS}>{LOADING_COPY.finishTrial}</p>
      </div>
    )
  }

  if (billing.status !== "ready" || billing.snapshot?.traxProActive) {
    return (
      <div className={`tt-phase4-dark ${AUTH_FLOW_PAGE_SHELL_CLASS} ${AUTH_FLOW_PAGE_CENTER_CLASS}`}>
        {billing.status === "error" ? (
          <EntitlementStatusNotice
            status="error"
            onRetry={() => void billing.refresh()}
            className="max-w-md"
          />
        ) : (
          <p className={AUTH_UTILITY_MUTED_TEXT_CLASS}>{LOADING_COPY.finishTrial}</p>
        )}
      </div>
    )
  }

  return (
    <div
      className={`tt-phase4-dark ${AUTH_FLOW_PAGE_SHELL_CLASS} relative flex min-h-[var(--app-viewport-height,100dvh)] items-center justify-center px-4 py-16`}
    >
      <img
        src="/tradetrax-bg.webp"
        alt=""
        className="absolute inset-0 h-full w-full object-cover opacity-40"
        aria-hidden
      />
      <div
        className="absolute inset-0 bg-[color:var(--tt-page)]/85"
        aria-hidden
      />

      <div className={`relative z-10 w-full max-w-lg ${AUTH_UTILITY_CARD_CLASS}`}>
        <p className={`text-sm font-semibold uppercase tracking-wide ${AUTH_UTILITY_POSITIVE_CLASS}`}>
          You&apos;re all set
        </p>
        <h1 className={`mt-2 ${AUTH_UTILITY_TITLE_CLASS}`}>Your profile is ready</h1>
        <p className={`mt-4 leading-relaxed ${AUTH_UTILITY_BODY_CLASS}`}>
          Continue on the Free plan anytime, or unlock {TRADETRAXS_PRO_PLAN.name}
          {purchase.headline ? ` with a ${purchase.offerSummary}` : ""}.{" "}
          {TRADETRAXS_PRO_PLAN.description}
        </p>

        <div className="mt-6">
          <TraxProBillingIntervalPicker
            value={billingInterval}
            onChange={(interval) => {
              setBillingInterval(interval)
              setCheckoutBillingInterval(interval)
            }}
            disabled={checkoutLoading || continueLoading}
            name="finish-trial-billing"
          />
        </div>

        {error ? (
          <p
            className={`mt-4 rounded-lg border border-[color:var(--tt-negative)]/30 bg-[color-mix(in_srgb,var(--tt-negative)_12%,transparent)] px-3 py-2 text-sm ${AUTH_UTILITY_NEGATIVE_CLASS}`}
          >
            {error}
          </p>
        ) : null}

        <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="secondary"
            disabled={checkoutLoading || continueLoading}
            onClick={() => void handleContinueFree()}
          >
            {continueLoading ? "Continuing…" : "Continue for free"}
          </Button>
          <Button
            type="button"
            variant="accent"
            disabled={checkoutLoading || continueLoading || purchase.purchaseDisabled}
            onClick={() => void handleStartTrial()}
          >
            {checkoutLoading ? "Starting checkout…" : purchase.buttonTitle}
          </Button>
        </div>

        <p className={`mt-4 text-center text-xs ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
          No pressure. Upgrade whenever you&apos;re ready.
        </p>
      </div>
    </div>
  )
}
