"use client"

import { useState } from "react"
import {
  TRADETRAXS_FREE_PLAN,
  TRADETRAXS_PRO_PLAN,
  TRADETRAXS_PRO_FEATURES_HEADING,
} from "@/lib/tradeTraxsPlans"
import { useTraxProPurchaseCopy } from "@/lib/traxProPriceCatalogClient"
import {
  TRAXPRO_DEFAULT_BILLING_INTERVAL,
  type TraxProBillingIntervalId,
} from "@/lib/traxProBillingPlans"
import { setCheckoutBillingInterval } from "@/lib/signupFlow"
import TradeTraxsProFeatureGroupsList from "@/app/components/pricing/TradeTraxsProFeatureGroupsList"
import TraxProSelectedPlanPrice from "@/app/components/TraxProSelectedPlanPrice"
import {
  PRICING_CARD_FEATURE_ITEM,
  PRICING_CARD_FEATURE_LIST,
  PRICING_CARD_FEATURE_TEXT,
  PRICING_CARD_PLAN_DESCRIPTION,
  PRICING_CARD_PRO_FEATURE_GROUP_HEADING_LANDING,
  PRICING_CARD_PRO_FEATURE_LIST,
  PRICING_CARD_PRO_FEATURES_HEADING,
  PRICING_CARD_PRO_PLAN_DESCRIPTION,
} from "@/lib/pricingPlanCardUi"
import TraxProBillingIntervalPicker from "@/app/components/TraxProBillingIntervalPicker"

type Props = {
  checkoutLoading: boolean
  onStartTrial: (billingInterval: TraxProBillingIntervalId) => void
  onStartFree: () => void
  showMarketingCTAs?: boolean
}

export default function LandingPricingSection({
  checkoutLoading,
  onStartTrial,
  onStartFree,
  showMarketingCTAs = true,
}: Props) {
  const purchase = useTraxProPurchaseCopy(true)
  const [billingInterval, setBillingInterval] = useState<TraxProBillingIntervalId>(
    TRAXPRO_DEFAULT_BILLING_INTERVAL
  )

  function handleIntervalChange(interval: TraxProBillingIntervalId) {
    setBillingInterval(interval)
    setCheckoutBillingInterval(interval)
  }

  return (
    <section
      id="pricing"
      className="tt-section tt-section--pricing relative z-10"
      aria-labelledby="pricing-heading"
    >
      <div className="tt-section-inner">
        <header className="tt-section-head tt-section-head--center tt-pricing-head">
          <h2 id="pricing-heading" className="tt-section-title">
            Start free.{" "}
            <span className="tt-title-accent">Upgrade when you&apos;re ready.</span>
          </h2>
          <p className="tt-section-lede tt-section-lede--center">
            Free is a real starting point, journal, core stats, psychology check-ins, and community.
            TraxPro adds the advanced analytics and tools serious traders reach for next, on the
            same account and trade history.
          </p>
        </header>

        <div className="tt-pricing-grid">
          <div className="tt-mkt-card tt-pricing-card">
            <h3 className="tt-pricing-plan-name">{TRADETRAXS_FREE_PLAN.name}</h3>
            <p className="tt-pricing-price">$0</p>
            <p className={PRICING_CARD_PLAN_DESCRIPTION}>
              {TRADETRAXS_FREE_PLAN.description}
            </p>
            <ul className={`${PRICING_CARD_FEATURE_LIST} grow-0`}>
              {TRADETRAXS_FREE_PLAN.features.map((line) => (
                <li key={line} className={PRICING_CARD_FEATURE_ITEM}>
                  <span className="tt-pricing-check" aria-hidden>
                    ✓
                  </span>
                  <span className={PRICING_CARD_FEATURE_TEXT}>{line}</span>
                </li>
              ))}
            </ul>
            {showMarketingCTAs ? (
              <button type="button" onClick={onStartFree} className="tt-btn tt-btn-secondary tt-pricing-cta">
                Start Free
              </button>
            ) : null}
          </div>

          <div className="tt-pricing-pro-wrap">
            <span className="tt-pricing-popular-badge">Most popular</span>
            <div className="tt-mkt-card tt-pricing-card tt-pricing-card--pro">
              <h3 className="tt-pricing-plan-name tt-pricing-plan-name--pro">
                {TRADETRAXS_PRO_PLAN.name}
              </h3>
              {purchase.headline ? (
                <p className="tt-pricing-pro-kicker">{purchase.headline}</p>
              ) : null}
              <TraxProSelectedPlanPrice
                interval={billingInterval}
                variant="full"
                className="mt-2 text-white"
              />
              <p className={PRICING_CARD_PRO_PLAN_DESCRIPTION}>
                {TRADETRAXS_PRO_PLAN.description}
              </p>
              <p className={PRICING_CARD_PRO_FEATURES_HEADING}>
                {TRADETRAXS_PRO_FEATURES_HEADING}
              </p>
              <TradeTraxsProFeatureGroupsList
                groupHeadingClassName={PRICING_CARD_PRO_FEATURE_GROUP_HEADING_LANDING}
                listClassName={PRICING_CARD_PRO_FEATURE_LIST}
                itemClassName={PRICING_CARD_FEATURE_ITEM}
                renderCheck={() => (
                  <span className="tt-pricing-check" aria-hidden>
                    ✓
                  </span>
                )}
              />
              {showMarketingCTAs ? (
                <>
                  <div className="mt-4 md:mt-6">
                    <TraxProBillingIntervalPicker
                      value={billingInterval}
                      onChange={handleIntervalChange}
                      disabled={checkoutLoading}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={checkoutLoading || purchase.purchaseDisabled}
                    onClick={() => onStartTrial(billingInterval)}
                    className="tt-btn tt-btn-primary tt-pricing-cta"
                  >
                    {checkoutLoading ? "Starting checkout…" : purchase.buttonTitle}
                  </button>
                  {purchase.finePrint ? (
                    <p className="tt-pricing-fine-print">{purchase.finePrint}</p>
                  ) : null}
                </>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
