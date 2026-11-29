/** Allowlisted dimensions for dynamic coach analytics (no arbitrary SQL). */
export type AnalyticsDimensionId =
  | "strategy"
  | "session"
  | "ticker"
  | "direction"
  | "weekday"
  | "trading_hour_et"
  | "hold_duration_band"
  | "conviction_band"
  | "execution_band"
  | "conviction_score"
  | "execution_score"
  | "emotion"
  | "mistake_type"
  | "followed_plan"
  | "sleep_hours_band"
  | "sleep_quality_band"
  | "stress_band"
  | "confluence_tag"
  | "account_mode"
  | "trade_mode"
  | "position_size_band"
  | "planned_rr_band"
  | "realized_rr_band"
  | "early_exit"
  | "after_prior_loss"
  | "after_prior_win"
  | "consecutive_losses_before"
  | "consecutive_wins_before"
  | "rule_compliance"
  | "violated_rule"
  | "market_condition"
  | "exit_emotion"
  | "dollar_risk_band"
  | "points_band"
  | "max_rr_reached_band"
  | "full_take_profit"
  | "exit_rr_band"
  | "morning_rating_band"
  | "energy_band"
  | "focus_band"

export type AnalyticsFilterOp = "eq" | "in" | "gte" | "lte" | "is_true" | "is_false"

export type AnalyticsMetricId =
  | "trade_count"
  | "priced_count"
  | "win_count"
  | "win_rate"
  | "total_pnl"
  | "avg_pnl"
  | "expectancy"
  | "avg_planned_rr"
  | "avg_realized_rr"
  | "avg_contracts"
  | "avg_hold_minutes"
  | "plan_adherence_rate"
  | "early_exit_rate"
  | "avg_conviction"
  | "avg_execution_rating"
  | "conviction_logged_rate"
  | "execution_logged_rate"
  | "rule_violation_rate"
  | "profit_factor"
  | "max_drawdown"
  | "avg_dollar_risk"
  | "avg_points"
  | "avg_max_rr_reached"

export type AnalyticsCompareMode = "scope_baseline" | "complement"

export type DynamicAnalyticsFilter = {
  dimension: AnalyticsDimensionId
  op: AnalyticsFilterOp
  value?: string | number | boolean | string[]
}

export type DynamicAnalyticsRequest = {
  /** Short label for logs only. */
  purpose?: string
  /** Individual Trade AI: which historical population to query. */
  population?: "all_accounts_before_entry" | "same_account_before_entry" | "current_journal"
  filters?: DynamicAnalyticsFilter[]
  groupBy?: AnalyticsDimensionId[]
  metrics?: AnalyticsMetricId[]
  compareTo?: AnalyticsCompareMode
  limit?: number
  minPricedTrades?: number
}

export type DynamicAnalyticsGroupRow = {
  groupKey: string
  groupLabels: Record<string, string>
  metrics: Record<string, number | null>
  limitations: string[]
}

export type DynamicAnalyticsResult = {
  scopeEligibleTrades: number
  filteredTrades: number
  pricedInFilter: number
  groups: DynamicAnalyticsGroupRow[]
  baseline: Record<string, number | null>
  compare?: Record<string, number | null>
  limitations: string[]
  associationDisclaimer: string
}