"use client"

import { memo } from "react"
import type {
  DashboardClientInsightsResult,
  DashboardInsightItem,
} from "@/lib/analytics/dashboardClientInsights"
import { COMPARATIVE_MIN_PER_SIDE } from "@/lib/analytics/knownPnl"
import {
  DashboardBestStrategyCard,
  DashboardInsightBodyFromText,
  DashboardInsightEmpty,
  DashboardInsightRow,
  DashboardInsightSection,
} from "./DashboardInsightUi"

type BestSetup = {
  strategy: string
  trades: number
  winRate: number
  totalPnL: number
}

type DashboardInsightsProps = {
  showInsights: boolean
  showBestSetup: boolean
  showWorstSetup: boolean
  showWarnings: boolean
  totalTrades: number
  hasTradingDayTimeSource: boolean
  clientInsights: DashboardClientInsightsResult
  insights: string[]
  combinedInsights: string[]
  worstInsight: string | null
  warnings: string[]
  insightBestSymbol: string | null
  insightBestSymbolAvg: number
  insightBestWeekday: string | null
  insightBestWeekdayAvg: number
  bestSetup: BestSetup | null
  sections?: "all" | "performance" | "records"
  /** Desktop V2 lower columns: split insight cards into left/right stacks. */
  column?: "left" | "right" | "all"
}

const SAMPLE_MIN = COMPARATIVE_MIN_PER_SIDE

function renderItems(items: DashboardInsightItem[]) {
  return (
    <ul className="tt-dash-insight-list">
      {items.map((item) => (
        <li key={item.id}>
          <DashboardInsightRow title={item.title} tone={item.tone} metric={item.metric}>
            <DashboardInsightBodyFromText text={item.body} tone={item.tone} />
          </DashboardInsightRow>
        </li>
      ))}
    </ul>
  )
}

function DashboardInsights({
  showInsights,
  showBestSetup,
  showWorstSetup,
  showWarnings,
  totalTrades,
  hasTradingDayTimeSource,
  clientInsights,
  bestSetup,
  sections = "all",
  column = "all",
}: DashboardInsightsProps) {
  const includePerformance = sections === "all" || sections === "performance"
  const includeRecords = sections === "all" || sections === "records"

  const showPerformanceCard = includePerformance && showInsights
  const showBestSetupCard = includeRecords && showBestSetup
  const showAdvanced = includeRecords && showInsights
  const showRisk = includeRecords && showWorstSetup
  const showBehavior = includeRecords && showWarnings

  const hasPerformance = clientInsights.performanceItems.length > 0
  const hasAdvanced = clientInsights.advancedEdgeItems.length > 0
  const hasRisk = clientInsights.riskItems.length > 0
  const hasBehavior = clientInsights.behaviorWarningItems.length > 0

  if (column === "left") {
    return (
      <>
        {showPerformanceCard ? (
          <DashboardInsightSection title="Performance Insights">
            {totalTrades > 0 && !hasTradingDayTimeSource ? (
              <DashboardInsightEmpty compact>
                Add entry/exit times to unlock trading-day weekday insights (6PM EST rollover).
              </DashboardInsightEmpty>
            ) : null}
            {hasPerformance ? (
              renderItems(clientInsights.performanceItems)
            ) : (
              <DashboardInsightEmpty compact>
                Not enough sample yet — need at least {SAMPLE_MIN} priced trades in two
                comparable session, symbol, or direction buckets (current filters).
              </DashboardInsightEmpty>
            )}
          </DashboardInsightSection>
        ) : null}

        {showAdvanced ? (
          <DashboardInsightSection title="Advanced Edge">
            {hasAdvanced ? (
              renderItems(clientInsights.advancedEdgeItems)
            ) : (
              <DashboardInsightEmpty compact>
                No qualifying combined setup — need {SAMPLE_MIN}+ trades on two comparable
                session/symbol/direction combos.
              </DashboardInsightEmpty>
            )}
          </DashboardInsightSection>
        ) : null}

        {showBehavior ? (
          <DashboardInsightSection title="Behavior Warnings">
            {hasBehavior ? (
              renderItems(clientInsights.behaviorWarningItems)
            ) : (
              <DashboardInsightEmpty compact>
                No behavioral flags for the current trade set.
              </DashboardInsightEmpty>
            )}
          </DashboardInsightSection>
        ) : null}
      </>
    )
  }

  if (column === "right") {
    return (
      <>
        {showBestSetupCard ? (
          <DashboardInsightSection title="Best Performing Strategy">
            {bestSetup ? (
              <DashboardBestStrategyCard {...bestSetup} />
            ) : (
              <DashboardInsightEmpty compact>
                Need at least {SAMPLE_MIN} priced trades on two strategies with positive net
                P&amp;L.
              </DashboardInsightEmpty>
            )}
          </DashboardInsightSection>
        ) : null}

        {showRisk ? (
          <DashboardInsightSection title="Risk Insights">
            {hasRisk ? (
              renderItems(clientInsights.riskItems)
            ) : (
              <DashboardInsightEmpty compact>
                No weakest combined setup with enough sample for this filter.
              </DashboardInsightEmpty>
            )}
          </DashboardInsightSection>
        ) : null}
      </>
    )
  }

  return (
    <div className="tt-dash-insights-stack" data-testid="dashboard.insights">
      {showPerformanceCard || (sections === "all" && showBestSetupCard) ? (
        <div className="tt-dash-insights-primary-grid">
          {showPerformanceCard ? (
            <DashboardInsightSection title="Performance Insights">
              {totalTrades > 0 && !hasTradingDayTimeSource ? (
                <DashboardInsightEmpty compact>
                  Add entry/exit times to unlock trading-day weekday insights (6PM EST
                  rollover).
                </DashboardInsightEmpty>
              ) : null}
              {hasPerformance ? (
                renderItems(clientInsights.performanceItems)
              ) : (
                <DashboardInsightEmpty compact>
                  Not enough sample yet — need at least {SAMPLE_MIN} priced trades in
                  two comparable session, symbol, or direction buckets (current filters).
                </DashboardInsightEmpty>
              )}
            </DashboardInsightSection>
          ) : null}

          {sections === "all" && showBestSetupCard ? (
            <DashboardInsightSection title="Best Performing Strategy">
              {bestSetup ? (
                <DashboardBestStrategyCard {...bestSetup} />
              ) : (
                <DashboardInsightEmpty compact>
                  Need at least {SAMPLE_MIN} priced trades on two strategies with positive
                  net P&amp;L.
                </DashboardInsightEmpty>
              )}
            </DashboardInsightSection>
          ) : null}
        </div>
      ) : null}

      {sections === "records" && showBestSetupCard ? (
        <DashboardInsightSection title="Best Performing Strategy">
          {bestSetup ? (
            <DashboardBestStrategyCard {...bestSetup} />
          ) : (
            <DashboardInsightEmpty compact>
              Need at least {SAMPLE_MIN} priced trades on two strategies with positive net
              P&amp;L.
            </DashboardInsightEmpty>
          )}
        </DashboardInsightSection>
      ) : null}

      {(showAdvanced || showRisk || showBehavior) && (
        <div className="tt-dash-insights-secondary-grid">
          {showAdvanced ? (
            <DashboardInsightSection title="Advanced Edge">
              {hasAdvanced ? (
                renderItems(clientInsights.advancedEdgeItems)
              ) : (
                <DashboardInsightEmpty compact>
                  No qualifying combined setup — need {SAMPLE_MIN}+ trades on two
                  comparable session/symbol/direction combos.
                </DashboardInsightEmpty>
              )}
            </DashboardInsightSection>
          ) : null}

          {showRisk ? (
            <DashboardInsightSection title="Risk Insights">
              {hasRisk ? (
                renderItems(clientInsights.riskItems)
              ) : (
                <DashboardInsightEmpty compact>
                  No weakest combined setup with enough sample for this filter.
                </DashboardInsightEmpty>
              )}
            </DashboardInsightSection>
          ) : null}
        </div>
      )}

      {showBehavior ? (
        <DashboardInsightSection title="Behavior Warnings">
          {hasBehavior ? (
            renderItems(clientInsights.behaviorWarningItems)
          ) : (
            <DashboardInsightEmpty compact>
              No behavioral flags for the current trade set.
            </DashboardInsightEmpty>
          )}
        </DashboardInsightSection>
      ) : null}
    </div>
  )
}

export default memo(DashboardInsights)