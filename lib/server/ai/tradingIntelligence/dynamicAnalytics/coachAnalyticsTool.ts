import type { TradingIntelligenceBundle } from "@/lib/server/ai/tradingIntelligence/types"
import { executeDynamicAnalyticsQuery } from "./executeQuery"
import { formatDynamicAnalyticsForTool } from "./formatToolResult"
import { prepareAnalyticsPopulation } from "./preparePopulation"
import type { DynamicAnalyticsRequest } from "./types"
import { ALLOWED_METRICS, ALLOWED_DIMENSIONS } from "./registry"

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
      },
    },
  },
}

export const COACH_ANALYTICS_TOOLS_PROMPT = `DYNAMIC ANALYTICS TOOL:
- You have compute_trading_analytics for validated multidimensional questions across the FULL locked scope.
- Prefer DASHBOARD ANALYTICS / SERVER TRADING INTELLIGENCE blocks when they already answer the question.
- Call the tool when you need cross-filters (e.g. NY session + high conviction + shorts), complements (filtered vs rest of scope), or grouped combinations not spelled out in the baseline context.
- Never invent statistics; cite trade counts and note low-sample limitations from tool output.
- For execution quality use avg_execution_rating / execution_score filters, not early_exit_rate alone.
- Associations are not causation.`

let populationCache = new WeakMap<
  TradingIntelligenceBundle,
  ReturnType<typeof prepareAnalyticsPopulation>
>()

function populationFor(bundle: TradingIntelligenceBundle) {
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

  const population = populationFor(bundle)
  const result = executeDynamicAnalyticsQuery(population, request)
  return formatDynamicAnalyticsForTool(result)
}