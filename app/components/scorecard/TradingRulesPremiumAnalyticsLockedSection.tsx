"use client"

import { Lock } from "lucide-react"
import TraxProFeatureGateButtonStack from "@/app/components/monetization/TraxProFeatureGateButtonStack"
import { traxProGateCardClassName } from "@/app/components/monetization/traxProPresentationChrome"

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
    <section
      className={`tt-scorecard-v2-card tt-scorecard-v2-rules-card mt-4 ${traxProGateCardClassName}`}
      data-testid="scorecard.rules.premiumLocked"
    >
      <h3 className="tt-scorecard-v2-section-heading">Included with TraxsPro</h3>
      <ul className="mt-3 space-y-3">
        {LOCKS.map((item) => (
          <li key={item.title} className="flex gap-2">
            <Lock
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[color:var(--tt-text-muted)]"
              aria-hidden
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[color:var(--tt-text)]">{item.title}</p>
              <p className="text-sm text-[color:var(--tt-text-secondary)]">{item.detail}</p>
            </div>
          </li>
        ))}
      </ul>
      <TraxProFeatureGateButtonStack
        feature="premium_analytics"
        previewFeature="tradingRules"
        previewTestId="scorecard.rules.previewSample"
        className="mt-4"
      />
    </section>
  )
}