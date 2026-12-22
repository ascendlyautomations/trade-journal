"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { useRouter } from "next/navigation"
import Modal from "@/app/components/ui/Modal"
import { buttonVariants, cn } from "@/app/components/ui"
import TraxProSelectedPlanPrice from "@/app/components/TraxProSelectedPlanPrice"
import TraxProBillingIntervalPicker, {
  TRAXPRO_DEFAULT_BILLING_INTERVAL,
} from "@/app/components/TraxProBillingIntervalPicker"
import { useUserProfile } from "@/lib/useUserProfile"
import {
  MONETIZATION_FLAGS_FAIL_CLOSED,
  type EffectiveMonetizationFlags,
} from "@/lib/monetizationConfig"
import {
  fetchMonetizationFlags,
  readCachedMonetizationFlags,
} from "@/lib/monetizationClient"
import {
  canPresentProPaywall,
  shouldGateProFeature,
} from "@/lib/proMonetizationPolicy"
import {
  type ProGateReason,
  parseProLimitPayload,
  proGateSubtitle,
} from "@/lib/proGateReason"
import {
  isSafeAutomaticRetry,
  safeRetryForProGateReason,
  type ProUpgradeRetryAction,
} from "@/lib/proUpgradeContinuation"
import {
  markStripeReconciliationPending,
  subscribeStripeReconciliationComplete,
} from "@/lib/stripeReconciliation"
import { supabase } from "@/lib/supabaseClient"
import { syncMembershipAfterStripeCheckout } from "@/lib/syncMembershipAfterStripeCheckout"
import { isProActive } from "@/lib/subscription"
import { useBillingEntitlement } from "@/app/components/monetization/BillingEntitlementProvider"
import { clientCheckoutBlockReason } from "@/lib/billingEntitlement"
import { loadBillingEntitlement } from "@/lib/billingEntitlementClient"
import { pickUserProfileFields } from "@/lib/UserProfileProvider"
import { logMonetizationFunnel } from "@/lib/monetizationTelemetry"
import { trackProductAnalytics } from "@/lib/productAnalytics/tracker"
import { PRODUCT_ANALYTICS_EVENTS } from "@/lib/productAnalytics/constants"
import { startTraxProCheckout } from "@/lib/startTraxProCheckout"
import { profileHasUsedCheckoutTrial } from "@/lib/checkoutTrial"
import { useTraxProPurchaseCopy } from "@/lib/traxProPriceCatalogClient"
import { isAuthenticatedMemberUser } from "@/lib/supabaseBearerFetch"
import { shouldSuppressProUpgradePresentation } from "@/lib/contextualTour/tourOnboardingGate"
import { TRAXPRO_MODAL_HEADING } from "@/lib/monetization/traxProPresentationCopy"

type PresentInput = {
  reason: ProGateReason
  retry?: ProUpgradeRetryAction
}

type ProUpgradeContextValue = {
  flags: EffectiveMonetizationFlags
  refreshFlags: () => Promise<void>
  shouldGateProFeature: (isPro: boolean) => boolean
  canPresentPaywall: boolean
  presentProUpgrade: (input: PresentInput) => boolean
  handleSupabaseLimitError: (error: unknown) => boolean
}

const ProUpgradeContext = createContext<ProUpgradeContextValue | null>(null)

export function ProUpgradeProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const { user, profile, refreshProfile } = useUserProfile()
  const billing = useBillingEntitlement()
  const reasonRef = useRef<ProGateReason | null>(null)
  const retryRef = useRef<ProUpgradeRetryAction | null>(null)
  const [flags, setFlags] = useState<EffectiveMonetizationFlags>(() => ({
    ...MONETIZATION_FLAGS_FAIL_CLOSED,
  }))
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState<ProGateReason | null>(null)
  const [retry, setRetry] = useState<ProUpgradeRetryAction | null>(null)
  const [billingInterval, setBillingInterval] = useState(
    TRAXPRO_DEFAULT_BILLING_INTERVAL
  )
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [checkoutError, setCheckoutError] = useState<string | null>(null)

  const refreshFlags = useCallback(async () => {
    if (!user?.id || !isAuthenticatedMemberUser(user)) {
      setFlags({ ...MONETIZATION_FLAGS_FAIL_CLOSED })
      return
    }
    const next = await fetchMonetizationFlags(user.id)
    setFlags(next)
  }, [user?.id])

  useEffect(() => {
    if (!user?.id || !isAuthenticatedMemberUser(user)) {
      setFlags({ ...MONETIZATION_FLAGS_FAIL_CLOSED })
      return
    }
    const cached = readCachedMonetizationFlags(user.id)
    if (cached) setFlags(cached)
    void refreshFlags()
  }, [user?.id, refreshFlags])

  const canPresentPaywall = canPresentProPaywall("web", flags)

  const gateProFeature = useCallback(
    (isPro: boolean) => shouldGateProFeature(isPro, flags),
    [flags]
  )

  useEffect(() => {
    reasonRef.current = reason
  }, [reason])

  useEffect(() => {
    retryRef.current = retry
  }, [retry])

  useEffect(() => {
    const userId = user?.id
    if (!userId) return
    return subscribeStripeReconciliationComplete(() => {
      void (async () => {
        const synced = await syncMembershipAfterStripeCheckout(
          supabase,
          userId,
          { pickProfile: pickUserProfileFields }
        )
        if (!synced.reconciled || !isProActive(synced.profile)) return
        await refreshProfile()
        await loadBillingEntitlement(userId, { force: true })
        logMonetizationFunnel({
          event: "entitlement_confirmed",
          platform: "web",
          reason: reasonRef.current ?? undefined,
          trialEligible: !profileHasUsedCheckoutTrial(synced.profile),
        })
        const pendingReason = reasonRef.current
        const pendingRetry =
          retryRef.current ??
          (pendingReason ? safeRetryForProGateReason(pendingReason) : null)
        setOpen(false)
        setReason(null)
        setRetry(null)
        if (pendingRetry && isSafeAutomaticRetry(pendingRetry)) {
          if (pendingRetry.kind === "open_route") {
            router.push(pendingRetry.path)
          }
        }
      })()
    })
  }, [user?.id, refreshProfile, router])

  const presentProUpgrade = useCallback(
    (input: PresentInput): boolean => {
      if (shouldSuppressProUpgradePresentation()) return false
      if (!canPresentPaywall) return false
      const autoRetry =
        input.retry ?? safeRetryForProGateReason(input.reason)
      setReason(input.reason)
      setRetry(autoRetry.kind === "none" ? null : autoRetry)
      setCheckoutError(null)
      setOpen(true)
      logMonetizationFunnel({
        event: "pro_gate_presented",
        platform: "web",
        reason: input.reason,
        trialEligible: !profileHasUsedCheckoutTrial(profile),
      })
      trackProductAnalytics(PRODUCT_ANALYTICS_EVENTS.paywallViewed, {
        gate_reason:
          input.reason.type === "limit"
            ? `limit:${input.reason.limit}`
            : `feature:${input.reason.feature}`,
      })
      if (!profileHasUsedCheckoutTrial(profile)) {
        logMonetizationFunnel({
          event: "trial_eligible",
          platform: "web",
          reason: input.reason,
          trialEligible: true,
        })
      }
      return true
    },
    [canPresentPaywall, profile]
  )

  const handleSupabaseLimitError = useCallback(
    (error: unknown): boolean => {
      const payload = parseProLimitPayload(error)
      if (!payload) return false
      return presentProUpgrade({
        reason: { type: "limit", limit: payload.limit },
      })
    },
    [presentProUpgrade]
  )

  const trialEligible = !profileHasUsedCheckoutTrial(profile)
  const purchase = useTraxProPurchaseCopy(trialEligible)
  const primaryCta = purchase.buttonTitle

  const startCheckout = async () => {
    if (!canPresentPaywall) return
    const block = clientCheckoutBlockReason({
      signedIn: Boolean(user?.id),
      status: billing.status,
      traxProActive: billing.snapshot?.traxProActive ?? null,
    })
    if (block) {
      setCheckoutError(block)
      if (billing.snapshot?.traxProActive) setOpen(false)
      return
    }
    setCheckoutLoading(true)
    setCheckoutError(null)
    logMonetizationFunnel({
      event: "purchase_started",
      platform: "web",
      reason: reason ?? undefined,
      trialEligible,
    })
    trackProductAnalytics(PRODUCT_ANALYTICS_EVENTS.monetizationUpgradeClicked, {
      gate_reason:
        reason == null
          ? "unknown"
          : reason.type === "limit"
            ? `limit:${reason.limit}`
            : `feature:${reason.feature}`,
      billing_provider: "stripe",
    })
    try {
      if (user?.id) {
        markStripeReconciliationPending(user.id)
      }
      const url = await startTraxProCheckout({ billingInterval })
      logMonetizationFunnel({
        event: "purchase_verified",
        platform: "web",
        detail: "checkout_redirect",
      })
      window.location.assign(url)
    } catch (err) {
      setCheckoutError(
        err instanceof Error ? err.message : "Checkout could not be started."
      )
      logMonetizationFunnel({
        event: "purchase_failed",
        platform: "web",
        detail: err instanceof Error ? err.message : "unknown",
      })
    } finally {
      setCheckoutLoading(false)
    }
  }

  const value = useMemo<ProUpgradeContextValue>(
    () => ({
      flags,
      refreshFlags,
      shouldGateProFeature: gateProFeature,
      canPresentPaywall,
      presentProUpgrade,
      handleSupabaseLimitError,
    }),
    [
      flags,
      refreshFlags,
      gateProFeature,
      canPresentPaywall,
      presentProUpgrade,
      handleSupabaseLimitError,
    ]
  )

  return (
    <ProUpgradeContext.Provider value={value}>
      {children}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        size="md"
        panelClassName="border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-6 text-[color:var(--tt-text)]"
      >
        <h2 className="text-xl font-semibold leading-snug text-[color:var(--tt-text)]">
          {TRAXPRO_MODAL_HEADING}
        </h2>
        {reason ? (
          <p className="mt-2 text-sm text-[color:var(--tt-text-secondary)]">
            {proGateSubtitle(reason)}
          </p>
        ) : null}
        <div className="mt-5 space-y-4">
          <TraxProSelectedPlanPrice interval={billingInterval} />
          <TraxProBillingIntervalPicker
            value={billingInterval}
            onChange={setBillingInterval}
          />
          {purchase.finePrint ? (
            <p className="text-xs leading-relaxed text-[color:var(--tt-text-muted)]">
              {purchase.finePrint}
            </p>
          ) : null}
        </div>
        {checkoutError ? (
          <p className="mt-3 text-sm text-[color:var(--tt-negative)]">{checkoutError}</p>
        ) : null}
        <div className="mt-6 flex flex-col gap-2">
          <button
            type="button"
            disabled={checkoutLoading || !canPresentPaywall || purchase.purchaseDisabled}
            className={cn(
              buttonVariants({ variant: "primary", size: "md" }),
              "w-full justify-center"
            )}
            onClick={() => void startCheckout()}
          >
            {checkoutLoading ? "Starting checkout…" : primaryCta}
          </button>
          <button
            type="button"
            className={cn(
              buttonVariants({ variant: "secondary", size: "md" }),
              "w-full justify-center"
            )}
            onClick={() => setOpen(false)}
          >
            Not now
          </button>
        </div>
      </Modal>
    </ProUpgradeContext.Provider>
  )
}

export function useProUpgrade(): ProUpgradeContextValue {
  const ctx = useContext(ProUpgradeContext)
  if (!ctx) {
    throw new Error("useProUpgrade must be used within ProUpgradeProvider")
  }
  return ctx
}

/** Safe when provider is optional (marketing pages). */
export function useProUpgradeOptional(): ProUpgradeContextValue | null {
  return useContext(ProUpgradeContext)
}
