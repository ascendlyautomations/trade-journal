import assert from "node:assert/strict"
import { describe, it } from "node:test"
import type { AnalyticsTradeRecord } from "./preparePopulation"
import { executeDynamicAnalyticsQuery } from "./executeQuery"
import type { AnalyticsDimensionId } from "./types"

function dim(
  overrides: Partial<Record<AnalyticsDimensionId, string | null>>
): Record<AnalyticsDimensionId, string | null> {
  const base: Record<AnalyticsDimensionId, string | null> = {
    strategy: null,
    session: null,
    ticker: null,
    direction: null,
    weekday: null,
    trading_hour_et: null,
    hold_duration_band: null,
    conviction_band: null,
    execution_band: null,
    emotion: null,
    mistake_type: null,
    followed_plan: null,
    sleep_hours_band: null,
    sleep_quality_band: null,
    stress_band: null,
    confluence_tag: null,
    account_mode: null,
    trade_mode: null,
    position_size_band: null,
    planned_rr_band: null,
    realized_rr_band: null,
    early_exit: null,
    after_prior_loss: null,
    consecutive_losses_before: null,
    rule_compliance: null,
    violated_rule: null,
    morning_rating_band: null,
    energy_band: null,
    focus_band: null,
    conviction_score: null,
    execution_score: null,
    market_condition: null,
    exit_emotion: null,
    dollar_risk_band: null,
    points_band: null,
    max_rr_reached_band: null,
    full_take_profit: null,
    exit_rr_band: null,
    after_prior_win: null,
    consecutive_wins_before: null,
  }
  return { ...base, ...overrides }
}

function tradeRow(
  id: string,
  pnl: number | null,
  dims: Partial<Record<AnalyticsDimensionId, string | null>>,
  extras?: Partial<AnalyticsTradeRecord>
): AnalyticsTradeRecord {
  return {
    tradeId: id,
    priced: pnl != null,
    pnl,
    win: pnl != null ? pnl > 0 : null,
    strategy: dims.strategy ?? null,
    session: dims.session ?? null,
    ticker: dims.ticker ?? null,
    direction: dims.direction ?? null,
    weekday: dims.weekday ?? null,
    tradingHourEt: 9,
    holdMinutes: 10,
    convictionBand: dims.conviction_band ?? null,
    executionBand: dims.execution_band ?? null,
    emotion: dims.emotion ?? null,
    mistakeType: dims.mistake_type ?? null,
    followedPlan: dims.followed_plan ?? null,
    sleepHoursBand: dims.sleep_hours_band ?? null,
    sleepQualityBand: dims.sleep_quality_band ?? null,
    stressBand: dims.stress_band ?? null,
    confluenceTags: [],
    accountMode: dims.account_mode ?? null,
    tradeMode: dims.trade_mode ?? null,
    positionSizeBand: dims.position_size_band ?? null,
    plannedRr: 2,
    realizedRr: 1,
    plannedRrBand: dims.planned_rr_band ?? null,
    realizedRrBand: dims.realized_rr_band ?? null,
    earlyExit: extras?.earlyExit ?? null,
    afterPriorLoss: extras?.afterPriorLoss ?? false,
    consecutiveLossesBefore: extras?.consecutiveLossesBefore ?? 0,
    convictionScore: extras?.convictionScore ?? null,
    executionScore: extras?.executionScore ?? null,
    ruleComplianceLabel: extras?.ruleComplianceLabel ?? null,
    violatedRuleLabel: extras?.violatedRuleLabel ?? null,
    violatedRuleLabels: extras?.violatedRuleLabels ?? [],
    afterPriorWin: extras?.afterPriorWin ?? false,
    consecutiveWinsBefore: extras?.consecutiveWinsBefore ?? 0,
    marketCondition: extras?.marketCondition ?? null,
    exitEmotion: extras?.exitEmotion ?? null,
    dollarRisk: extras?.dollarRisk ?? null,
    points: extras?.points ?? null,
    maxRrReached: extras?.maxRrReached ?? null,
    exitRr: extras?.exitRr ?? null,
    fullTakeProfit: extras?.fullTakeProfit ?? null,
    contracts: extras?.contracts ?? null,
    chronology: extras?.chronology ?? {
      entry_time: "2026-01-01T10:00:00.000Z",
      exit_time: null,
      trade_date: null,
      date: null,
      created_at: "2026-01-01T10:00:00.000Z",
    },
    dimensions: dim(dims),
    ...extras,
  }
}

describe("executeDynamicAnalyticsQuery", () => {
  const population: AnalyticsTradeRecord[] = [
    tradeRow("a", 100, {
      session: "New York",
      conviction_band: "high (4-5)",
      direction: "long",
    }),
    tradeRow("b", -50, {
      session: "New York",
      conviction_band: "high (4-5)",
      direction: "short",
    }),
    tradeRow("c", 80, {
      session: "London",
      conviction_band: "low (1-2)",
      direction: "long",
    }),
    tradeRow("d", null, {
      session: "New York",
      conviction_band: "high (4-5)",
    }),
  ]

  it("reports full scope population counts", () => {
    const result = executeDynamicAnalyticsQuery(population, {})
    assert.equal(result.scopeEligibleTrades, 4)
    assert.equal(result.filteredTrades, 4)
    assert.equal(result.baseline.trade_count, 4)
    assert.equal(result.baseline.priced_count, 3)
  })

  it("matches NY session alias against stored session label", () => {
    const result = executeDynamicAnalyticsQuery(population, {
      filters: [{ dimension: "session", op: "eq", value: "NY" }],
      metrics: ["trade_count", "priced_count", "win_rate"],
    })
    assert.equal(result.filteredTrades, 3)
    assert.equal(result.groups[0]?.metrics.priced_count, 2)
    assert.ok(
      result.groups[0]?.limitations.some((l) => l.includes("Sample size")) ||
        (result.groups[0]?.metrics.priced_count ?? 0) < 8
    )
  })

  it("filters consecutive losses before entry using numeric eq", () => {
    const streakPop: AnalyticsTradeRecord[] = [
      tradeRow(
        "s1",
        10,
        { position_size_band: "1 contract", consecutive_losses_before: "0 prior losses" },
        { consecutiveLossesBefore: 0 }
      ),
      tradeRow(
        "s2",
        10,
        {
          position_size_band: "4+ contracts",
          consecutive_losses_before: "2 prior losses",
        },
        { consecutiveLossesBefore: 2, contracts: 5 }
      ),
      tradeRow(
        "s3",
        -5,
        {
          position_size_band: "4+ contracts",
          consecutive_losses_before: "2 prior losses",
        },
        { consecutiveLossesBefore: 2, contracts: 5 }
      ),
    ]
    const result = executeDynamicAnalyticsQuery(streakPop, {
      filters: [{ dimension: "consecutive_losses_before", op: "eq", value: 2 }],
      metrics: ["trade_count", "avg_contracts"],
      compareTo: "complement",
    })
    assert.equal(result.filteredTrades, 2)
    assert.ok(result.compare)
    assert.equal(result.groups[0]?.metrics.trade_count, 2)
  })

  it("groups shorts by confluence tag filter", () => {
    const withTags: AnalyticsTradeRecord[] = [
      {
        ...tradeRow("x", 50, { direction: "short" }),
        confluenceTags: ["FVG"],
        dimensions: dim({ direction: "short", confluence_tag: "FVG" }),
      },
      {
        ...tradeRow("y", 50, { direction: "short" }),
        confluenceTags: ["FVG"],
        dimensions: dim({ direction: "short", confluence_tag: "FVG" }),
      },
      {
        ...tradeRow("z", -20, { direction: "long" }),
        confluenceTags: ["OB"],
        dimensions: dim({ direction: "long", confluence_tag: "OB" }),
      },
    ]
    const result = executeDynamicAnalyticsQuery(withTags, {
      filters: [
        { dimension: "direction", op: "eq", value: "short" },
        { dimension: "confluence_tag", op: "eq", value: "FVG" },
      ],
      metrics: ["trade_count", "win_rate", "total_pnl"],
    })
    assert.equal(result.filteredTrades, 2)
    assert.equal(result.groups[0]?.metrics.win_rate, 1)
  })

  it("filters and averages conviction scores numerically", () => {
    const scored: AnalyticsTradeRecord[] = [
      tradeRow("c1", 100, { conviction_score: "5" }, { convictionScore: 5 }),
      tradeRow("c2", -10, { conviction_score: "5" }, { convictionScore: 5 }),
      tradeRow("c3", 50, { conviction_score: "2" }, { convictionScore: 2 }),
    ]
    const result = executeDynamicAnalyticsQuery(scored, {
      filters: [{ dimension: "conviction_score", op: "gte", value: 4 }],
      metrics: ["trade_count", "avg_conviction", "win_rate"],
    })
    assert.equal(result.filteredTrades, 2)
    assert.equal(result.groups[0]?.metrics.avg_conviction, 5)
  })

  it("computes max_drawdown in chronological order", () => {
    const ordered: AnalyticsTradeRecord[] = [
      tradeRow("dd1", 100, {}, {
        chronology: { entry_time: "2026-01-01T10:00:00.000Z" },
      }),
      tradeRow("dd2", -200, {}, {
        chronology: { entry_time: "2026-01-02T10:00:00.000Z" },
      }),
      tradeRow("dd3", 50, {}, {
        chronology: { entry_time: "2026-01-03T10:00:00.000Z" },
      }),
    ]
    const result = executeDynamicAnalyticsQuery(ordered, {
      metrics: ["max_drawdown"],
    })
    assert.equal(result.groups[0]?.metrics.max_drawdown, 200)
  })

  it("averages contracts from recorded quantities not bands", () => {
    const sized: AnalyticsTradeRecord[] = [
      tradeRow(
        "c1",
        10,
        { position_size_band: "1 contract" },
        { contracts: 2 }
      ),
      tradeRow(
        "c2",
        10,
        { position_size_band: "4+ contracts" },
        { contracts: 4 }
      ),
    ]
    const result = executeDynamicAnalyticsQuery(sized, {
      metrics: ["avg_contracts"],
    })
    assert.equal(result.groups[0]?.metrics.avg_contracts, 3)
  })

  it("rejects unsupported groupBy in limitations", () => {
    const result = executeDynamicAnalyticsQuery(population, {
      groupBy: ["strategy", "session", "ticker", "direction"] as AnalyticsDimensionId[],
    })
    assert.ok(
      result.limitations.some((l) => l.includes("at most 3")),
      result.limitations.join(";")
    )
  })
})