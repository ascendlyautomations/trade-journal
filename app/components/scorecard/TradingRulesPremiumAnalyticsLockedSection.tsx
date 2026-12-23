"use client"

import { LineChart, PieChart, TrendingUp } from "lucide-react"
import { cn } from "@/app/components/ui"
import TraxProFeatureGateButtonStack from "@/app/components/monetization/TraxProFeatureGateButtonStack"
import { traxProGateCardClassName } from "@/app/components/monetization/traxProPresentationChrome"

const TILES = [
  {
    title: "Compliance trends",
    detail: "Weekly and monthly adherence over time.",
    icon: TrendingUp,
  },
  {
    title: "Violation breakdowns",
    detail: "Most broken rules, worst days, and patterns.",
    icon: PieChart,
  },
  {
    title: "Rule impact",
    detail: "Followed vs broken rules and your P&L.",
    icon: LineChart,
  },
] as const

/** TraxPro upsell — advanced compliance analytics preview on Scorecard & Rules. */
export default function TradingRulesPremiumAnalyticsLockedSection() {
  return (
    <section
      className={cn(traxProGateCardClassName, "tt-scorecard-v2-card tt-scorecard-v2-rules-advanced-locked p-5")}
      data-testid="scorecard.rules.premiumLocked"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="tt-scorecard-v2-section-heading">Advanced Compliance Analytics</h2>
        <span className="tt-scorecard-v2-traxpro-chip">TraxPro</span>
      </div>

      <ul className="tt-scorecard-v2-advanced-tile-grid mt-3">
        {TILES.map(({ title, detail, icon: Icon }) => (
          <li key={title} className="tt-scorecard-v2-advanced-tile">
            <Icon
              className="h-5 w-5 shrink-0 text-[color:var(--tt-accent)]"
              strokeWidth={1.75}
              aria-hidden
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[color:var(--tt-text)]">{title}</p>
              <p className="mt-0.5 text-xs leading-snug text-[color:var(--tt-text-secondary)]">
                {detail}
              </p>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex justify-stretch sm:justify-end">
        <TraxProFeatureGateButtonStack
          feature="premium_analytics"
          previewFeature="tradingRules"
          previewTestId="scorecard.rules.previewSample"
          unlockTestId="scorecard.rules.upgrade"
          layout="split"
          className="sm:max-w-none"
        />
      </div>
    </section>
  )
}