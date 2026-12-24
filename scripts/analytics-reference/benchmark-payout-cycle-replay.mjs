/**
 * Replay benchmark funded-account payout cycles using production Record Payout rules:
 * - balanceBefore = lifetime trade-sim balance at payout time (payouts are not subtracted from lifetime sim)
 * - balanceAfter = balanceBefore − payout_amount (default payout setup)
 * - drawdown floor via computePayoutDrawdownFloor + resolveDefaultPayoutDrawdownBehavior
 * - open cycle after last payout: cycle_start_balance = balanceAfter, floor/behavior persisted on row
 */
import { createHash } from "node:crypto"
import {
  computePropfirmAccountMetrics,
  computePayoutDrawdownFloor,
  getPropfirmTradeEpochMs,
  parseAccountSizeToNumber,
} from "../../lib/propfirmMetrics.ts"
import {
  buildPayoutCycleContext,
  resolveDefaultPayoutDrawdownBehavior,
} from "../../lib/propfirmPayoutCycles.ts"

export const BENCHMARK_OPEN_CYCLE_KEYS = {
  funded_50k: "payout-cycle:open:funded_50k",
  funded_150k: "payout-cycle:open:funded_150k",
}

/** Production benchmark funded account rules (namespaced seed). */
export const BENCHMARK_FUNDED_ACCOUNT_DEFAULTS = {
  "Apex 50K Funded": {
    account_size: 50000,
    max_drawdown: 2500,
    payout_drawdown_behavior: null,
    remember_payout_drawdown_behavior: false,
    mode: "Funded",
  },
  "Apex 150K Funded": {
    account_size: 150000,
    max_drawdown: 5000,
    payout_drawdown_behavior: null,
    remember_payout_drawdown_behavior: false,
    mode: "Funded",
  },
}

const SLOT_BY_ACCOUNT_NAME = {
  "Apex 50K Funded": "funded_50k",
  "Apex 150K Funded": "funded_150k",
}

/** Stable payout amounts (do not change totals / withdrawal ledger). */
export const BENCHMARK_FUNDED_PAYOUT_SPECS = {
  funded_50k: [
    { key: "payout:001", amount: 1250, cycle: 1 },
    { key: "payout:004", amount: 980, cycle: 2 },
    { key: "payout:006", amount: 1425, cycle: 3 },
    { key: "payout:009", amount: 1100, cycle: 4 },
    { key: "payout:011", amount: 1675, cycle: 5 },
  ],
  funded_150k: [
    { key: "payout:002", amount: 2100, cycle: 1 },
    { key: "payout:007", amount: 2450, cycle: 2 },
    { key: "payout:010", amount: 1890, cycle: 3 },
  ],
}

/** Pre-timeline correction dates (revert helper). */
export const BENCHMARK_LEGACY_PAYOUT_ENDED = {
  "payout:001": "2026-09-05",
  "payout:002": "2026-08-30",
  "payout:004": "2026-09-28",
  "payout:006": "2026-10-18",
  "payout:007": "2026-10-30",
  "payout:009": "2026-11-08",
  "payout:010": "2026-12-05",
  "payout:011": "2026-12-12",
}

function tradeEquityPoints(trades) {
  const rows = trades
    .map((t) => ({
      ms: getPropfirmTradeEpochMs(t),
      pnl: Number(t.pnl) || 0,
    }))
    .filter((r) => r.ms != null)
    .sort((a, b) => a.ms - b.ms)
  let cum = 0
  return rows.map((r) => ({ ms: r.ms, cum: (cum += r.pnl) }))
}

function payoutEndedAtIso(ms) {
  const ended = new Date(ms)
  ended.setUTCHours(16, 0, 0, 0)
  if (ended.getTime() <= ms) ended.setUTCDate(ended.getUTCDate() + 1)
  return ended.toISOString().replace(".000", "")
}

/**
 * Realistic benchmark payout dates from trade P&L (amounts unchanged).
 * 50K: cumulative profit must cover cumulative payouts (possible: 6430 <= 13884).
 * 150K: lifetime profit < total payouts; each date requires profit >= that payout and balance >= amount.
 */
export function scheduleBenchmarkFundedPayoutDates(slot, trades, startingBalance) {
  const specs = BENCHMARK_FUNDED_PAYOUT_SPECS[slot]
  if (!specs) throw new Error(`Unknown slot ${slot}`)
  const points = tradeEquityPoints(trades)
  if (!points.length) throw new Error(`No trades to schedule payouts for ${slot}`)
  const maxCum = points[points.length - 1].cum
  let lastMs = -1
  let cumulativePayout = 0
  const schedule = []

  for (const spec of specs) {
    cumulativePayout += spec.amount
    let hit = null
    if (slot === "funded_50k") {
      hit = points.find((p) => p.ms > lastMs && p.cum >= cumulativePayout)
    } else {
      const need = Math.min(spec.amount, maxCum)
      hit = points.find(
        (p) =>
          p.ms > lastMs &&
          p.cum >= need &&
          startingBalance + p.cum >= spec.amount
      )
      if (hit) lastMs = hit.ms + 86_400_000
    }
    if (!hit) {
      throw new Error(
        `Cannot schedule ${spec.key} on ${slot} (max cum ${round2(maxCum)})`
      )
    }
    if (slot === "funded_50k") lastMs = hit.ms
    schedule.push({
      ...spec,
      ended_at: payoutEndedAtIso(hit.ms),
      ended: payoutEndedAtIso(hit.ms).slice(0, 10),
      cumAtPayout: round2(hit.cum),
      cumulativePayout,
    })
  }
  return schedule
}

export function alignClosedCyclesToPayoutSchedule(closedCycles, schedule) {
  const byCycle = new Map(schedule.map((s) => [s.cycle, s]))
  return closedCycles.map((row) => {
    const spec = byCycle.get(row.cycle_number)
    if (!spec) return row
    return { ...row, ended_at: spec.ended_at }
  })
}

/**
 * Reference expectations from export + replay (post-correction shape).
 * @param {object} input
 * @param {object[]} input.trades
 * @param {object[]} input.payoutCycles
 * @param {object[]} input.accounts
 * @param {string} input.namespace
 */
export function buildBenchmarkFundedPropFirmReference(input) {
  const rows = []
  for (const account of input.accounts ?? []) {
    const slot = SLOT_BY_ACCOUNT_NAME[account.name]
    if (!slot) continue
    const defaults = BENCHMARK_FUNDED_ACCOUNT_DEFAULTS[account.name]
    if (!defaults) continue
    const accountId = account.id
    const closed = input.payoutCycles.filter(
      (c) =>
        c.account_id === accountId &&
        c.ended_at != null &&
        c.payout_amount != null &&
        Number(c.payout_amount) > 0
    )
    if (!closed.length) continue
    const trades = input.trades
      .filter((t) => t.account_key === slot || t.account_id === accountId)
      .map(mapExportTradeToPropfirmRow)
    const starting = parseAccountSizeToNumber(defaults)
    const schedule = scheduleBenchmarkFundedPayoutDates(slot, trades, starting)
    const closedAligned = alignClosedCyclesToPayoutSchedule(
      closed.sort((a, b) => a.cycle_number - b.cycle_number),
      schedule
    )
    const replay = replayBenchmarkFundedPayoutCycles({
      account: { id: accountId, name: account.name, ...defaults },
      trades,
      closedCycles: closedAligned,
      openCycleId: benchmarkOpenCycleId(input.namespace, slot),
      openCycleNote: `[${input.namespace}] ${BENCHMARK_OPEN_CYCLE_KEYS[slot]}`,
    })
    rows.push(replay.summary)
  }
  return rows
}

export function benchmarkOpenCycleId(namespace, slotKey) {
  const key = BENCHMARK_OPEN_CYCLE_KEYS[slotKey]
  if (!key) throw new Error(`Unknown funded slot ${slotKey}`)
  const h = createHash("md5").update(`${namespace}:${key}`).digest("hex")
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`
}

function round2(n) {
  return Math.round(n * 100) / 100
}

function tradesBeforeTime(trades, ms) {
  return trades.filter((t) => {
    const tm = getPropfirmTradeEpochMs(t)
    return tm != null && tm <= ms
  })
}

function activeCycleFromClosed(closed, balanceAfter, behavior, floor) {
  return {
    id: closed.id,
    account_id: closed.account_id,
    user_id: closed.user_id,
    started_at: closed.ended_at,
    ended_at: null,
    cycle_start_balance: balanceAfter,
    payout_amount: null,
    balance_before_payout: null,
    balance_after_payout: balanceAfter,
    drawdown_behavior: behavior,
    drawdown_floor_after_payout: floor,
    cycle_number: (closed.cycle_number ?? 0) + 1,
    note: closed.note,
  }
}

/**
 * @param {object} input
 * @param {object} input.account — accounts row with rules + size
 * @param {object[]} input.trades — propfirm trade rows (pnl, entry/exit times)
 * @param {object[]} input.closedCycles — namespaced completed cycles, any order
 * @param {string} input.openCycleId
 * @param {string} input.openCycleNote
 */
export function replayBenchmarkFundedPayoutCycles(input) {
  const starting = parseAccountSizeToNumber(input.account)
  const maxDd = Number(input.account.max_drawdown) || 0
  const closed = [...input.closedCycles].sort(
    (a, b) => Date.parse(a.ended_at) - Date.parse(b.ended_at)
  )

  let activeCycle = null
  const closedUpdates = []

  for (const row of closed) {
    const endedMs = Date.parse(row.ended_at)
    const tradesBefore = tradesBeforeTime(input.trades, endedMs)
    const ctx = buildPayoutCycleContext(activeCycle, starting)
    const metrics = computePropfirmAccountMetrics(tradesBefore, input.account, ctx)
    const behavior = resolveDefaultPayoutDrawdownBehavior(input.account, activeCycle)
    const balanceBefore = round2(metrics.lifetimeTrailingMetrics.currentBalance)
    const payoutAmount = Number(row.payout_amount)
    const balanceAfter = round2(balanceBefore - payoutAmount)
    const floor = computePayoutDrawdownFloor(
      behavior,
      starting,
      metrics.cycleTrailingMetrics,
      maxDd
    )

    const cycleStartBalance =
      activeCycle?.cycle_start_balance ?? row.cycle_start_balance ?? starting
    const startedAt =
      activeCycle?.started_at ?? row.started_at ?? row.ended_at

    closedUpdates.push({
      ...row,
      started_at: startedAt,
      ended_at: row.ended_at,
      cycle_start_balance: round2(cycleStartBalance),
      payout_amount: payoutAmount,
      balance_before_payout: balanceBefore,
      balance_after_payout: balanceAfter,
      drawdown_behavior: behavior,
      drawdown_floor_after_payout: floor,
    })

    activeCycle = activeCycleFromClosed(
      { ...row, cycle_number: row.cycle_number, ended_at: row.ended_at },
      balanceAfter,
      behavior,
      floor
    )
  }

  if (!activeCycle) {
    throw new Error("No closed payout cycles to replay")
  }

  const openCycle = {
    id: input.openCycleId,
    user_id: activeCycle.user_id,
    account_id: activeCycle.account_id,
    started_at: activeCycle.started_at,
    ended_at: null,
    cycle_start_balance: activeCycle.cycle_start_balance,
    payout_amount: null,
    balance_before_payout: null,
    balance_after_payout: activeCycle.balance_after_payout,
    drawdown_behavior: activeCycle.drawdown_behavior,
    drawdown_floor_after_payout: activeCycle.drawdown_floor_after_payout,
    cycle_number: activeCycle.cycle_number,
    note: input.openCycleNote,
  }

  const finalCtx = buildPayoutCycleContext(openCycle, starting)
  const finalMetrics = computePropfirmAccountMetrics(
    input.trades,
    input.account,
    finalCtx
  )
  const payoutsTotal = round2(
    closedUpdates.reduce((s, c) => s + Number(c.payout_amount), 0)
  )

  return {
    closedUpdates,
    openCycle,
    summary: {
      accountId: input.account.id,
      accountName: input.account.name,
      startingBalance: starting,
      maxDrawdown: maxDd,
      payoutsTotal,
      lifetimePnl: round2(finalMetrics.lifetimeTotalPnL),
      displayCurrentBalance: round2(finalMetrics.displayCurrentBalance),
      cyclePnl: round2(finalMetrics.cyclePnL),
      drawdownRoom: round2(finalMetrics.cycleTrailingMetrics.distanceToDD),
      drawdownFloor: round2(finalMetrics.cycleTrailingMetrics.drawdownFloor),
      trailingBreached: finalMetrics.cycleTrailingMetrics.breachedTrailingDD,
      cycleFailed: finalMetrics.cycleProgress.isFailed,
      tradeCount: input.trades.length,
    },
  }
}

export function mapExportTradeToPropfirmRow(row) {
  return {
    id: row.trade_id ?? row.id,
    pnl: row.pnl,
    created_at: row.entry_time ?? row.exit_time,
    entry_time: row.entry_time,
    exit_time: row.exit_time,
  }
}