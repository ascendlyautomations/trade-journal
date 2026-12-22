"use client"

import TraxProLockedBenefitsCard from "@/app/components/monetization/TraxProLockedBenefitsCard"

const LOCKS = [
  {
    title: "Compliance trends",
    detail: "Weekly and monthly adherence over time.",
  },
  {
    title: "Violation breakdowns",
    detail: "Most broken rules, worst days, and recurring patterns.",
  },
  {
    title: "Rule impact",
    detail: "How followed vs broken rules relate to your P&L.",
  },
] as const

/** Upsell for full Trading Rules analytics — mirrors iOS `TradingRulesPremiumAnalyticsLockedSection`. */
export default function TradingRulesPremiumAnalyticsLockedSection() {
  return (
    <TraxProLockedBenefitsCard
      benefits={LOCKS}
      feature="premium_analytics"
      previewFeature="tradingRules"
      previewTestId="scorecard.rules.previewSample"
      unlockTestId="scorecard.rules.upgrade"
      testId="scorecard.rules.premiumLocked"
      className="tt-scorecard-v2-card tt-scorecard-v2-rules-card mt-4"
      buttonLayout="stack"
    />
  )
}