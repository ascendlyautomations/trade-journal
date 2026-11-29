import type { TradingIntelligenceBundle } from "@/lib/server/ai/tradingIntelligence/types"
import { executeDynamicAnalyticsQuery } from "./executeQuery"
import { formatDynamicAnalyticsForTool } from "./formatToolResult"
import { prepareAnalyticsPopulation } from "./preparePopulation"
import type { DynamicAnalyticsRequest } from "./types"
import { ALLOWED_METRICS, ALLOWED_DIMENSIONS } from "./registry"
import {
  TRADE_POPULATION_IDS,
  tradePopulationToolHint,
} from "@/lib/server/ai/tradingIntelligence/tradePopulationIds"
import type { AnalyticsTradeRecord } from "./preparePopulation"

export const COACH_COMPUTE_TRADING_ANALYTICS_TOOL = {
  type: "function" as const,
  function: {
    name: "compute_trading_analytics",
    description:
      "Run validated multidimensional analytics on the FULL scoped trade population (not samples). Use for cross-filter questions (e.g. setup + session + conviction). Filter/group dimensions are allowlisted. Use avg_execution_rating and avg_conviction for execution quality — not early_exit_rate. Rule dimensions: rule_compliance, violated_rule. Returns trade counts, win rates, P&L, R:R, and sample-size notes.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        purpose: {
          type: "string",
          description: "Short reason for this query (not shown to user).",
        },
        filters: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            properties: {
              dimension: {
                type: "string",
                enum: [...ALLOWED_DIMENSIONS],
              },
              op: {
                type: "string",
                enum: ["eq", "in", "gte", "lte", "is_true", "is_false"],
              },
              value: {
                description:
                  "Filter value. Session accepts NY/London aliases. consecutive_losses_before accepts 0-3+ or labels like \"2 prior losses\".",
              },
            },
            required: ["dimension", "op"],
          },
        },
        groupBy: {
          type: "array",
          items: { type: "string", enum: [...ALLOWED_DIMENSIONS] },
          maxItems: 3,
        },
        metrics: {
          type: "array",
          items: { type: "string", enum: ALLOWED_METRICS },
        },
        compareTo: {
          type: "string",
          enum: ["scope_baseline", "complement"],
        },
        limit: { type: "integer", minimum: 1, maximum: 12 },
        minPricedTrades: { type: "integer", minimum: 1, maximum: 50 },
        population: {
          type: "string",
          enum: [...TRADE_POPULATION_IDS],
          description:
            "Individual Trade AI only. Default all_accounts_before_entry. same_account_before_entry = account-specific through entry. current_journal = full eligible journal including trades after the anchor (never use for as-at-entry comparisons).",
        },
      },
    },
  },
}

const COACH_ANALYTICS_TOOLS_PROMPT_BASE = `DYNAMIC ANALYTICS TOOL:
- You have compute_trading_analytics for validated multidimensional questions across the FULL locked scope.
- Prefer DASHBOARD ANALYTICS / SERVER TRADING INTELLIGENCE blocks when they already answer the question.
- Call the tool when you need cross-filters (e.g. NY session + high conviction + shorts), complements (filtered vs rest of scope), or grouped combinations not spelled out in the baseline context.
- Never invent statistics; cite trade counts and note low-sample limitations from tool output.
- For execution quality use avg_execution_rating / execution_score filters, not early_exit_rate alone.
- Associations are not causation.`

export const COACH_ANALYTICS_TOOLS_PROMPT = COACH_ANALYTICS_TOOLS_PROMPT_BASE

export const TRADE_COACH_ANALYTICS_TOOLS_PROMPT = `${COACH_ANALYTICS_TOOLS_PROMPT_BASE}

INDIVIDUAL TRADE AI POPULATIONS:
- Default population: all_accounts_before_entry (retrospective through anchor entry, all eligible accounts).
- same_account_before_entry: account-specific history through entry.
- current_journal: full journal including post-entry trades — only when the trader asks about later outcomes.
${TRADE_POPULATION_IDS.map((id) => `- ${id}: ${tradePopulationToolHint(id)}`).join("\n")}`

let populationCache = new WeakMap<
  TradingIntelligenceBundle,
  ReturnType<typeof prepareAnalyticsPopulation>
>()

function recordsForPopulation(
  bundle: TradingIntelligenceBundle,
  request: DynamicAnalyticsRequest
): AnalyticsTradeRecord[] {
  const want = request.population ?? "all_accounts_before_entry"
  if (bundle.tradeAnalyticsPopulations?.length) {
    const match = bundle.tradeAnalyticsPopulations.find((p) => p.id === want)
    if (match) return match.analyticsRecords
    const fallback = bundle.tradeAnalyticsPopulations.find(
      (p) => p.id === "all_accounts_before_entry"
    )
    if (fallback) return fallback.analyticsRecords
  }
  let pop = populationCache.get(bundle)
  if (!pop) {
    pop = prepareAnalyticsPopulation(bundle)
    populationCache.set(bundle, pop)
  }
  return pop
}

export function runComputeTradingAnalyticsTool(
  bundle: TradingIntelligenceBundle,
  rawArgs: string
): string {
  let request: DynamicAnalyticsRequest = {}
  try {
    const parsed = JSON.parse(rawArgs) as DynamicAnalyticsRequest
    request = parsed ?? {}
  } catch {
    return "Tool error: invalid JSON arguments."
  }

  const population = recordsForPopulation(bundle, request)
  const result = executeDynamicAnalyticsQuery(population, request)
  return formatDynamicAnalyticsForTool(result)
}