#!/usr/bin/env node
/**
 * Independent reference calculator CLI (no DB, no app analytics imports).
 * Usage: node scripts/compute-analytics-reference.mjs [timeframe] [account_scope]
 */

import { aggregateMetrics, filterByAccountScope, filterTradesByTimeframe, generateTrades } from "./analytics-reference/core.mjs"

const timeframe = process.argv[2] ?? "all_time"
const scope = process.argv[3] ?? "all_accounts"

const { trades } = generateTrades()
const filtered = filterByAccountScope(filterTradesByTimeframe(trades, timeframe), scope)
const metrics = aggregateMetrics(filtered, `${timeframe}|${scope}`)
console.log(JSON.stringify(metrics, null, 2))