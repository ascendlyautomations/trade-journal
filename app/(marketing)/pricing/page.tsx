"use client"

import "../../publicInformationalTheme.css"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { enterSignupFlow, setCheckoutBillingInterval } from "@/lib/signupFlow"
import { useUserProfile } from "@/lib/useUserProfile"
import { FeedbackModal, useFeedbackPopup } from "@/app/components/ui"
import { feedbackPresets } from "@/lib/feedbackPresets"
import {
  TRADETRAXS_FREE_PLAN,
  TRADETRAXS_PRO_PLAN,
  TRADETRAXS_PRO_FEATURES_HEADING,
} from "@/lib/tradeTraxsPlans"
import { profileHasUsedCheckoutTrial } from "@/lib/checkoutTrial"
import { useTraxProPurchaseCopy } from "@/lib/traxProPriceCatalogClient"
import {
  TRAXPRO_DEFAULT_BILLING_INTERVAL,
  type TraxProBillingIntervalId,
} from "@/lib/traxProBillingPlans"
import { startTraxProCheckout } from "@/lib/startTraxProCheckout"
import { useBillingEntitlement } from "@/app/components/monetization/BillingEntitlementProvider"
import { clientCheckoutBlockReason } from "@/lib/billingEntitlement"
import TraxProBillingIntervalPicker from "@/app/components/TraxProBillingIntervalPicker"
import TraxProSelectedPlanPrice from "@/app/components/TraxProSelectedPlanPrice"
import TradeTraxsProFeatureGroupsList from "../../components/pricing/TradeTraxsProFeatureGroupsList"
import {
  PRICING_CARD_FEATURE_ITEM,
  PRICING_CARD_FEATURE_LIST,
  PRICING_CARD_PLAN_DESCRIPTION,
  PRICING_CARD_PRO_FEATURE_GROUP_HEADING,
  PRICING_CARD_PRO_FEATURE_LIST,
  PRICING_CARD_PRO_FEATURES_HEADING_ALT,
  PRICING_CARD_PRO_PLAN_DESCRIPTION_LIGHT,
  PRICING_PAGE_CTA_FINE_PRINT,
  PRICING_PAGE_PRIMARY_CTA,
  PRICING_PAGE_WHY_PRO_BULLETS,
  PRICING_PAGE_WHY_PRO_ITEM,
  PRICING_PAGE_WHY_PRO_LIST,
} from "@/lib/pricingPlanCardUi"
import { COMPANY_PAGE_TOP } from "@/lib/companyPageUi"
import { PAGE_HEADING_MARKETING_CLASS } from "@/lib/pageHeadingStyles"

function CheckIcon({ bright = false }: { bright?: boolean }) {
  return (
    <svg
      className={`mt-0.5 h-5 w-5 shrink-0 ${bright ? "text-teal-300" : "text-teal-400/70"}`}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
      aria-hidden
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  )
}

export default function PricingPage() {
  const { showPopup, feedbackModalProps } = useFeedbackPopup()
  const { user, profile } = useUserProfile()
  const billing = useBillingEntitlement()
  const purchase = useTraxProPurchaseCopy(
    !user || !profileHasUsedCheckoutTrial(profile)
  )
  const router = useRouter()
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [billingInterval, setBillingInterval] = useState<TraxProBillingIntervalId>(
    TRAXPRO_DEFAULT_BILLING_INTERVAL
  )

  function handleIntervalChange(interval: TraxProBillingIntervalId) {
    setBillingInterval(interval)
    setCheckoutBillingInterval(interval)
  }

  async function handleTraxProCheckout() {
    setCheckoutLoading(true)
    setCheckoutBillingInterval(billingInterval)
    try {
      if (!user) {
        enterSignupFlow()
        setCheckoutLoading(false)
        router.push("/login?tab=signup")
        return
      }

      const block = clientCheckoutBlockReason({
        signedIn: true,
        status: billing.status,
        traxProActive: billing.snapshot?.traxProActive ?? null,
      })
      if (block) {
        showPopup(feedbackPresets.subscriptionCheckoutFailed(block))
        return
      }

      const url = await startTraxProCheckout({ billingInterval })
      window.location.href = url
    } catch (e) {
      console.error("Checkout error:", e)
      showPopup(feedbackPresets.subscriptionCheckoutFailed("Checkout failed"))
    } finally {
      setCheckoutLoading(false)
    }
  }

  return (
    <>
      <FeedbackModal {...feedbackModalProps} />
      <div
        className={`tt-public-dark min-h-screen bg-gradient-to-br from-[#0f172a] via-[#1e3a8a] to-[#065f46] px-4 pb-14 text-white sm:px-6 sm:pb-20 ${COMPANY_PAGE_TOP}`}
      >
        <div className="mx-auto flex max-w-5xl flex-col items-center">
          <h1 className={`max-w-3xl text-center leading-tight tracking-tight ${PAGE_HEADING_MARKETING_CLASS}`}>
            Take Your Trading to the Next Level
          </h1>
          <p className="mt-2 max-w-2xl text-center text-base text-gray-200 md:mt-3 sm:text-lg md:text-xl">
            Stop guessing. Start tracking, analyzing, and improving with real
            data.
          </p>
          <p className="mt-3 text-center text-sm font-medium text-teal-300/90 md:mt-4 sm:text-base">
            Trusted by growing traders every day
          </p>

          <div className="mt-8 grid w-full max-w-4xl gap-8 sm:mt-10 lg:grid-cols-2 lg:items-start lg:gap-10">
            <div className="order-2 flex w-full min-w-0 flex-col self-start rounded-2xl border border-white/10 bg-white/[0.06] px-5 pt-8 pb-6 opacity-90 shadow-lg backdrop-blur-md sm:px-8 lg:order-1">
              <h2 className="text-lg font-semibold text-gray-200">{TRADETRAXS_FREE_PLAN.name}</h2>
              <p className="mt-2 text-3xl font-bold tracking-tight text-gray-100">
                $0
              </p>
              <p className={PRICING_CARD_PLAN_DESCRIPTION}>
                {TRADETRAXS_FREE_PLAN.description}
              </p>

              <ul className={`${PRICING_CARD_FEATURE_LIST} grow-0 text-gray-400`}>
                {TRADETRAXS_FREE_PLAN.features.map((f) => (
                  <li key={f} className={PRICING_CARD_FEATURE_ITEM}>
                    <CheckIcon />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => router.push("/login")}
                className="mt-3 w-full rounded-xl bg-white py-3 text-center text-sm font-semibold text-black transition hover:bg-gray-100"
              >
                Start Free
              </button>
            </div>

            <div className="relative z-10 order-1 flex min-w-0 flex-col rounded-2xl border-2 border-blue-500 bg-white/10 p-5 shadow-lg backdrop-blur-md max-lg:scale-100 sm:p-6 lg:scale-105 lg:shadow-2xl">
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-gradient-to-r from-blue-500 to-teal-400 px-4 py-1.5 text-xs font-bold uppercase tracking-wide text-white shadow-lg">
                🔥 Most Popular
              </span>

              <h2 className="mt-0 text-xl font-bold text-white">{TRADETRAXS_PRO_PLAN.name}</h2>
              <TraxProSelectedPlanPrice interval={billingInterval} variant="full" className="text-white" />
              {purchase.offerSummary ? (
                <p className="mt-1 text-xs text-gray-400">{purchase.offerSummary}</p>
              ) : null}
              <p className={PRICING_CARD_PRO_PLAN_DESCRIPTION_LIGHT}>
                {TRADETRAXS_PRO_PLAN.description}
              </p>

              <p className={PRICING_CARD_PRO_FEATURES_HEADING_ALT}>
                {TRADETRAXS_PRO_FEATURES_HEADING}
              </p>
              <TradeTraxsProFeatureGroupsList
                groupHeadingClassName={PRICING_CARD_PRO_FEATURE_GROUP_HEADING}
                listClassName={PRICING_CARD_PRO_FEATURE_LIST}
                itemClassName={PRICING_CARD_FEATURE_ITEM}
                renderCheck={({ bright } = {}) => <CheckIcon bright={bright} />}
              />

              <div className="mt-4">
                <TraxProBillingIntervalPicker
                  value={billingInterval}
                  onChange={handleIntervalChange}
                  disabled={checkoutLoading}
                />
              </div>

              <button
                type="button"
                disabled={checkoutLoading || purchase.purchaseDisabled}
                onClick={handleTraxProCheckout}
                className={PRICING_PAGE_PRIMARY_CTA}
              >
                {checkoutLoading ? "Loading…" : purchase.buttonTitle}
              </button>
              {purchase.finePrint ? (
                <div className={PRICING_PAGE_CTA_FINE_PRINT}>
                  <p>{purchase.finePrint}</p>
                  {purchase.postTrialFootnote(billingInterval) ? (
                    <p>{purchase.postTrialFootnote(billingInterval)}</p>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>

          <p className="mt-12 max-w-lg text-center text-sm italic text-gray-400 sm:text-base">
            Most traders upgrade within their first week after seeing their
            data.
          </p>

          <section
            className="mt-12 w-full max-w-3xl rounded-2xl border border-white/10 bg-white/5 p-8 backdrop-blur-sm sm:p-10"
            aria-labelledby="why-traxpro-heading"
          >
            <h2
              id="why-traxpro-heading"
              className="text-center text-xl font-bold text-white sm:text-2xl"
            >
              Why {TRADETRAXS_PRO_PLAN.name}?
            </h2>
            <ul className={PRICING_PAGE_WHY_PRO_LIST}>
              {PRICING_PAGE_WHY_PRO_BULLETS.map((line) => (
                <li key={line} className={PRICING_PAGE_WHY_PRO_ITEM}>
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-400" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </section>

          <p className="mt-12 text-sm text-gray-400">
            <Link href="/" className="text-blue-400 hover:underline">
              ← Back to home
            </Link>
          </p>
        </div>
      </div>
    </>
  )
}
