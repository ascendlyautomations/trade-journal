"use client"

import { Lock, Sparkles } from "lucide-react"
import TraxProFeatureGateButtonStack from "@/app/components/monetization/TraxProFeatureGateButtonStack"
import { traxProGateCardClassName } from "@/app/components/monetization/traxProPresentationChrome"
import {
  TRADING_RULES_PREMIUM_CATEGORIES,
  premiumSettingsCardsForCategory,
} from "@/lib/analytics/tradingRulesSettingsTier"

/** Locked TraxsPro rule families in Settings → Trading Rules — mirrors iOS `TradingRulesPremiumLockedSection`. */
export default function TradingRulesPremiumSettingsLockedSection() {
  return (
    <section
      className={`${traxProGateCardClassName} p-5`}
      data-testid="settings.tradingRules.premiumLocked"
    >
      <div className="flex items-center gap-1.5">
        <Sparkles className="h-4 w-4 text-[color:var(--tt-accent)]" aria-hidden />
        <h3 className="text-base font-semibold text-[color:var(--tt-text)]">TraxPro rules</h3>
      </div>
      <p className="mt-1 text-sm text-[color:var(--tt-text-secondary)]">
        Risk limits, discipline timers, and performance targets unlock with TraxPro. Your saved Pro
        rule values stay on file if you downgrade.
      </p>

      {TRADING_RULES_PREMIUM_CATEGORIES.map((category) => {
        const cards = premiumSettingsCardsForCategory(category)
        if (cards.length === 0) return null
        return (
          <div key={category} className="mt-4">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[color:var(--tt-text-muted)]">
              {category}
            </p>
            <ul className="mt-2 divide-y divide-[color:var(--tt-border)] rounded-lg border border-[color:var(--tt-border)]">
              {cards.map((card) => (
                <li key={card.id} className="flex gap-2 px-3 py-2.5">
                  <Lock
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[color:var(--tt-text-muted)]"
                    aria-hidden
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[color:var(--tt-text)]">{card.title}</p>
                    <p className="text-xs text-[color:var(--tt-text-secondary)]">{card.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )
      })}

      <p className="mt-3 text-xs text-[color:var(--tt-text-muted)]">And many more trading rules…</p>

      <TraxProFeatureGateButtonStack
        feature="premium_analytics"
        previewFeature="tradingRules"
        className="mt-4"
      />
    </section>
  )
}