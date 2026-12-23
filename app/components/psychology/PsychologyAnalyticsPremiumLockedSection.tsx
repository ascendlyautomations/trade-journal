"use client"

import TraxProLockedBenefitsCard from "@/app/components/monetization/TraxProLockedBenefitsCard"

const LOCKS = [
  {
    title: "Psychology insights",
    detail:
      "Compare check-in patterns to win rate and P&L on matched days.",
  },
  {
    title: "Advanced analytics",
    detail:
      "Sleep, stress, discipline, and emotion splits with both sides of each comparison.",
  },
  {
    title: "Psychology Coach",
    detail:
      "Daily recommendations based on your analytics and check-ins.",
  },
] as const

/** TraxPro upsell for comparisons, insights, and coach — mirrors iOS `PsychologyAnalyticsPremiumLockedSection`. */
export default function PsychologyAnalyticsPremiumLockedSection() {
  return (
    <TraxProLockedBenefitsCard
      heading="Included with TraxPro"
      benefits={LOCKS}
      feature="premium_analytics"
      previewFeature="dashboard"
      previewTestId="psychologyAnalytics.preview"
      unlockTestId="psychologyAnalytics.upgrade"
      testId="psychologyAnalytics.lockedSection"
      className="tt-psych-v2-card"
      buttonLayout="row"
    />
  )
}