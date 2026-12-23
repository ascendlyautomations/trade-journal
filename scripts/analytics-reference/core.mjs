/**
 * Independent analytics reference calculations (not imported from app analytics modules).
 * Deterministic dataset generation for staging benchmark verification.
 */

import { createHash } from "node:crypto"

export const TARGET_USER = {
  email: "bruh@gmail.com",
  userId: "65447cf3-ef6c-43c5-a4ad-9f5843214977",
}

export const STAGING_REF = "vasclfbyzwlhngbiwiaq"
export const PRODUCTION_REF = "fobudrkniacatvilbofw"

export const PRNG_SEED = Number(process.env.ANALYTICS_REF_PRNG_SEED ?? 20251222)
export const REFERENCE_AS_OF = process.env.REFERENCE_AS_OF ?? "2026-12-22"
export const CALC_REF_TIMESTAMP =
  process.env.CALC_REF_TIMESTAMP ?? `${REFERENCE_AS_OF}T23:59:59-05:00` // frozen for relative timeframes
export const NAMESPACE = process.env.ANALYTICS_REF_NAMESPACE ?? "analytics_reference_4mo_v1"
export const SEED_ID = process.env.ANALYTICS_REF_SEED_ID ?? "analytics-reference-4mo-001"
export const DB_SEED_NAMESPACE = `test_trading_seed:${SEED_ID}`

export const TRADE_COUNT = Number(process.env.ANALYTICS_REF_TRADE_COUNT ?? 480)
export const BREAKEVEN_ABS_PNL = 0.01

/** Aligns with scripts/seed-test-trading-account.sql account quotas (500 total default). */
export const ACCOUNTS = [
  {
    key: "personal_live",
    name: "Personal Live",
    category: "Personal",
    mode: "Live",
    size: 25000,
    quota: 140,
    sql_label: "Personal Live",
  },
  {
    key: "apex_50k_funded",
    name: "Apex 50K Funded",
    category: "Prop Firm",
    mode: "Funded",
    size: 50000,
    quota: 110,
    sql_label: "Apex 50K Funded",
  },
  {
    key: "apex_150k_funded",
    name: "Apex 150K Funded",
    category: "Prop Firm",
    mode: "Funded",
    size: 150000,
    quota: 95,
    sql_label: "Apex 150K Funded",
  },
  {
    key: "apex_50k_eval",
    name: "Apex 50K Evaluation",
    category: "Prop Firm",
    mode: "Evaluation",
    size: 50000,
    quota: 75,
    sql_label: "Apex 50K Evaluation",
  },
  {
    key: "practice_sim",
    name: "Practice Sim",
    category: "Personal",
    mode: "Sim",
    size: 50000,
    quota: 60,
    sql_label: "Practice Sim",
  },
]

export const TICKERS = [
  { symbol: "MNQ", pointValue: 2, fee: 1.02, base: 22850 },
  { symbol: "NQ", pointValue: 20, fee: 4.04, base: 22850 },
  { symbol: "MES", pointValue: 5, fee: 1.02, base: 5800 },
  { symbol: "ES", pointValue: 50, fee: 4.04, base: 5800 },
]

const SESSIONS = [
  { key: "NY AM", entryHourMin: 9, entryHourMax: 12 },
  { key: "NY PM", entryHourMin: 13, entryHourMax: 16 },
  { key: "London", entryHourMin: 3, entryHourMax: 7 },
  { key: "Asia", entryHourMin: 20, entryHourMax: 23 },
]

const STRATEGIES = ["ORB", "Pullback", "Reversal", "Breakout", "VWAP Fade"]
const MARKETS = ["Trending", "Ranging", "Choppy", "High Volatility"]
const EMOTIONS = ["Calm", "Focused", "Anxious", "Frustrated", "Confident", "FOMO"]
const CONFLUENCES = ["VWAP", "PDH/PDL", "Liquidity sweep", "FVG", "Order block"]

export function mulberry32(seed) {
  let t = seed >>> 0
  return () => {
    t += 0x6d2b79f5
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

export function detUuid(key) {
  const h = createHash("md5").update(`${NAMESPACE}:${key}`).digest("hex")
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`
}

export function periodBounds() {
  const end = new Date(`${REFERENCE_AS_OF}T12:00:00Z`)
  const start = new Date(end)
  start.setUTCMonth(start.getUTCMonth() - 4)
  return {
    PERIOD_START: start.toISOString().slice(0, 10),
    PERIOD_END: REFERENCE_AS_OF,
  }
}

function etOffsetForDate(dateStr) {
  const y = Number(dateStr.slice(0, 4))
  const secondSundayMarch = nthWeekdayOfMonth(y, 3, 0, 2)
  const firstSundayNovember = nthWeekdayOfMonth(y, 11, 0, 1)
  const d = new Date(`${dateStr}T12:00:00Z`)
  if (d >= secondSundayMarch && d < firstSundayNovember) return "-04:00"
  return "-05:00"
}

function nthWeekdayOfMonth(year, month, weekday, n) {
  const first = new Date(Date.UTC(year, month - 1, 1))
  let count = 0
  for (let day = 1; day <= 31; day++) {
    const cur = new Date(Date.UTC(year, month - 1, day))
    if (cur.getUTCMonth() !== month - 1) break
    if (cur.getUTCDay() === weekday) {
      count++
      if (count === n) return cur
    }
  }
  return new Date(Date.UTC(year, month - 1, 1))
}

export function isoEt(dateStr, hour, minute) {
  const offset = etOffsetForDate(dateStr)
  return `${dateStr}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00${offset}`
}

export function formatEtInstant(ms) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(ms))
  const y = parts.find((p) => p.type === "year")?.value
  const m = parts.find((p) => p.type === "month")?.value
  const d = parts.find((p) => p.type === "day")?.value
  const h = parts.find((p) => p.type === "hour")?.value
  const min = parts.find((p) => p.type === "minute")?.value
  const sec = parts.find((p) => p.type === "second")?.value
  return `${y}-${m}-${d}T${h}:${min}:${sec}${etOffsetForDate(`${y}-${m}-${d}`)}`
}

export function calendarDay(entryTime) {
  return entryTime.slice(0, 10)
}

export function legacyTradingDayKey(entryTime) {
  const d = new Date(entryTime)
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(d)
  const y = parts.find((p) => p.type === "year")?.value
  const m = parts.find((p) => p.type === "month")?.value
  const day = parts.find((p) => p.type === "day")?.value
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0)
  let date = new Date(`${y}-${m}-${day}T12:00:00Z`)
  if (hour >= 18) {
    date = new Date(date.getTime() + 86400000)
  }
  const cy = date.getUTCFullYear()
  const cm = String(date.getUTCMonth() + 1).padStart(2, "0")
  const cd = String(date.getUTCDate()).padStart(2, "0")
  return `${cy}-${cm}-${cd}`
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)]
}

export function round2(n) {
  return Math.round(n * 100) / 100
}

export function round4(n) {
  return Math.round(n * 10000) / 10000
}

export function csvEscape(v) {
  if (v == null || v === "") return ""
  const s = String(v)
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`
  return s
}

export function toCsv(headers, rows) {
  const lines = [headers.join(",")]
  for (const row of rows) {
    lines.push(headers.map((h) => csvEscape(row[h])).join(","))
  }
  return lines.join("\n") + "\n"
}

function allCalendarDays(start, end) {
  const days = []
  for (
    let d = new Date(`${start}T12:00:00Z`);
    d <= new Date(`${end}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1)
  ) {
    days.push(d.toISOString().slice(0, 10))
  }
  return days
}

function tradingDaysInRange(start, end, rng) {
  const days = []
  for (
    let d = new Date(`${start}T12:00:00Z`);
    d <= new Date(`${end}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1)
  ) {
    const key = d.toISOString().slice(0, 10)
    const dow = d.getUTCDay()
    if (dow === 0) continue
    if (dow === 6 && rng() < 0.85) continue
    if (rng() < 0.04) continue
    days.push(key)
  }
  return days
}

function monthSegment(dayIndex, totalDays) {
  const q = Math.floor((dayIndex / Math.max(totalDays, 1)) * 4)
  return Math.min(3, q)
}

/** Month arcs: profitable/inconsistent → drawdown → strong → mixed recovery */
function segmentParams(seg, rng) {
  const table = [
    { winP: 0.54, pnlScale: 1.0, discipline: 0.72, stressBias: 0.45 },
    { winP: 0.36, pnlScale: 0.85, discipline: 0.48, stressBias: 0.75 },
    { winP: 0.63, pnlScale: 1.15, discipline: 0.86, stressBias: 0.35 },
    { winP: 0.5, pnlScale: 1.0, discipline: 0.78, stressBias: 0.5 },
  ]
  const base = table[seg]
  return {
    ...base,
    revenge: seg === 1 && rng() < 0.22,
    overtrade: seg === 2 && rng() < 0.18,
  }
}

export function generateTrades() {
  const { PERIOD_START, PERIOD_END } = periodBounds()
  const rng = mulberry32(PRNG_SEED)
  const tradeDays = tradingDaysInRange(PERIOD_START, PERIOD_END, rng)
  const trades = []
  let seq = 0
  let dayIdx = 0
  let streak = 0
  let lastOutcome = null

  const accountSlots = []
  for (const acc of ACCOUNTS) {
    for (let i = 0; i < acc.quota; i++) accountSlots.push(acc)
  }
  while (accountSlots.length < TRADE_COUNT) accountSlots.push(ACCOUNTS[0])
  accountSlots.length = TRADE_COUNT

  const tradesPerDayTarget = Math.ceil(TRADE_COUNT / tradeDays.length)

  for (let i = 0; i < accountSlots.length; i++) {
    const acc = accountSlots[i]
    if (i > 0 && i % tradesPerDayTarget === 0) dayIdx++
    const day = tradeDays[dayIdx % tradeDays.length]
    const seg = monthSegment(dayIdx, tradeDays.length)
    const segP = segmentParams(seg, rng)

    seq++
    const fingerprint = `${DB_SEED_NAMESPACE}:trade:${day}:${String(seq).padStart(4, "0")}`
    const id = detUuid(fingerprint)

    const ticker = pick(rng, TICKERS)
    const direction = rng() < 0.49 ? "Long" : "Short"
    let contracts =
      ticker.symbol === "NQ" || ticker.symbol === "ES"
        ? 1
        : 1 + Math.floor(rng() * 4)

    const sess = pick(rng, SESSIONS)
    let session = sess.key
    let entryHour =
      sess.entryHourMin +
      Math.floor(rng() * (sess.entryHourMax - sess.entryHourMin + 1))

    if (seq % 47 === 0) entryHour = 17
    if (seq % 53 === 0) entryHour = 19

    const entryMinute = [2, 8, 15, 22, 31, 38, 44, 52][Math.floor(rng() * 8)]
    const entryTime = isoEt(day, entryHour, entryMinute)
    const holdMin = 2 + Math.floor(rng() * 120)
    const entryMs = new Date(entryTime).getTime()
    const exitTime = formatEtInstant(entryMs + holdMin * 60000)

    let isWin = rng() < segP.winP
    if (lastOutcome === "loss" && segP.revenge && rng() < 0.35) isWin = false
    if (lastOutcome === "win" && segP.overtrade && rng() < 0.3) isWin = rng() < 0.42

    let pnl
    if (rng() < 0.06) pnl = 0
    else if (isWin) pnl = round2((35 + rng() * 480) * segP.pnlScale)
    else pnl = round2(-(40 + rng() * 420) * (seg === 1 ? 1.25 : 1))

    if (seq % 23 === 0) pnl = null
    if (seq % 29 === 0) contracts = null

    const pv = (contracts ?? 1) * ticker.pointValue
    const points = pnl == null ? null : round4(pnl / pv)
    const entryPrice = round2(ticker.base + (rng() - 0.5) * 60)
    const exitPrice =
      points == null
        ? null
        : round2(direction === "Long" ? entryPrice + points : entryPrice - points)

    const targetedRr = seq % 17 === 0 ? null : round2(1.2 + rng() * 2.8)
    const plannedRisk = round2(120 + rng() * 380)
    const realizedRr =
      pnl == null || pnl === 0
        ? pnl === 0
          ? 0
          : null
        : round2(Math.sign(pnl) * Math.min(5, Math.abs(pnl) / Math.max(plannedRisk, 50)))
    const maxRrReached =
      realizedRr == null ? null : round2(realizedRr + (rng() < 0.4 ? rng() * 1.2 : 0))

    const dollarRisk = seq % 21 === 0 ? null : round2(plannedRisk)
    const commission = round2((contracts ?? 1) * ticker.fee * 2)

    const ruleViolation =
      rng() < 0.12 / segP.discipline ||
      (dollarRisk != null && dollarRisk > 500) ||
      (seg === 1 && rng() < 0.08)

    const followedPlan = !ruleViolation && rng() < segP.discipline
    const conviction = Math.min(5, Math.max(1, Math.floor(2 + rng() * 4 + (isWin ? 0.3 : -0.5))))
    const executionQuality = Math.min(
      5,
      Math.max(1, Math.floor(2 + segP.discipline * 2 + (rng() - 0.5) * 2))
    )

    const copyLeader = seq <= 12 ? trades[0]?.trade_id ?? "" : ""
    const isCopy =
      seq >= 2 &&
      seq <= 12 &&
      (acc.key === "apex_50k_funded" || acc.key === "practice_sim")

    trades.push({
      trade_id: id,
      import_fingerprint: fingerprint,
      account_key: acc.key,
      account_name: acc.name,
      account_category: acc.category,
      account_mode: acc.mode,
      account_size: acc.size,
      ticker: ticker.symbol,
      direction,
      contracts,
      entry_price: entryPrice,
      exit_price: exitPrice,
      entry_time: entryTime,
      exit_time: exitTime,
      duration_minutes: holdMin,
      trade_date: calendarDay(entryTime),
      legacy_trading_day_et_18h: legacyTradingDayKey(entryTime),
      session,
      strategy: pick(rng, STRATEGIES),
      confluences: pick(rng, CONFLUENCES),
      plan_tag: rng() < 0.68 ? "A+ Setup" : "B Setup",
      pnl,
      commission,
      points,
      points_targeted: targetedRr != null ? round4(Math.abs(points ?? 1) * (targetedRr ?? 1)) : null,
      dollar_risk: dollarRisk,
      rr_target: targetedRr,
      realized_rr: realizedRr,
      max_rr_reached: maxRrReached,
      full_tp: pnl != null && pnl > 0 && rng() < 0.38,
      early_exit: pnl != null && pnl > 0 && rng() < 0.22,
      conviction,
      execution_quality: executionQuality,
      emotion: pick(rng, EMOTIONS),
      followed_plan: followedPlan,
      followed_bias: rng() < 0.7,
      market_condition: pick(rng, MARKETS),
      news_event: rng() < 0.07,
      intentional_rule_violation: ruleViolation,
      psychology_notes:
        seg === 1 && !followedPlan ? "Revenge-style sizing after morning loss" : "",
      copy_group_id: isCopy ? "copy_mirror_personal_to_funded" : "",
      copy_source_trade_id: isCopy ? copyLeader : "",
      month_segment: seg + 1,
    })

    if (pnl != null) {
      if (pnl > BREAKEVEN_ABS_PNL) {
        streak = lastOutcome === "win" ? streak + 1 : 1
        lastOutcome = "win"
      } else if (pnl < -BREAKEVEN_ABS_PNL) {
        streak = lastOutcome === "loss" ? streak + 1 : 1
        lastOutcome = "loss"
      } else {
        lastOutcome = "breakeven"
      }
    }
  }

  return { trades, tradeDays, period: { PERIOD_START, PERIOD_END } }
}

export function generateCheckIns(tradeDays, trades) {
  const rng = mulberry32(PRNG_SEED + 99)
  const pnlByDay = new Map()
  for (const t of trades) {
    if (t.pnl == null) continue
    const d = t.trade_date
    pnlByDay.set(d, round2((pnlByDay.get(d) ?? 0) + t.pnl))
  }

  const rows = []
  for (const date of tradeDays) {
    if (rng() < 0.22) continue
    const dayPnl = pnlByDay.get(date) ?? 0
    const stressfulDay = dayPnl < -400
    const id = detUuid(`${NAMESPACE}:checkin:${date}`)
    const sleepQuality = stressfulDay
      ? Math.max(1, Math.min(5, 2 + Math.floor(rng() * 2)))
      : 2 + Math.floor(rng() * 4)
    const stress = stressfulDay
      ? 3 + Math.floor(rng() * 3)
      : 1 + Math.floor(rng() * 3)
    rows.push({
      check_in_id: id,
      check_in_date: date,
      sleep_hours: round2(5 + rng() * 3.5),
      sleep_quality: sleepQuality,
      morning_rating: 1 + Math.floor(rng() * 5),
      stress_level: stress,
      energy_level: 1 + Math.floor(rng() * 5),
      focus_level: 1 + Math.floor(rng() * 5),
      daily_reflection: stressfulDay ? "Oversized after red open; need pause rule" : "Routine prep",
      notes: `[${DB_SEED_NAMESPACE}] benchmark check-in`,
      incomplete: rng() < 0.08,
    })
  }
  return rows
}

export const TRADING_RULES = {
  schema: "trading_preferences_reference_v1",
  namespace: NAMESPACE,
  db_seed_namespace: DB_SEED_NAMESPACE,
  global: {
    trading_style: "day_trader",
    preferred_sessions: ["NY AM", "NY PM", "London", "Asia"],
    primary_instruments: ["MNQ", "NQ", "MES", "ES"],
    target_rr: 2.0,
    max_trades_per_day: 8,
    daily_loss_limit: 800,
    daily_profit_target: 1200,
    max_weekly_loss: 2500,
    max_drawdown_goal: 3500,
    max_risk_per_trade: 400,
    min_acceptable_rr: 1.1,
    max_contracts_per_trade: 5,
    consecutive_loss_pause: 3,
    breakeven_tolerance: 25,
    planned_start_minute: 570,
    planned_end_minute: 960,
    allowed_trading_days: ["monday", "tuesday", "wednesday", "thursday", "friday"],
  },
  account_overrides: [
    { account_key: "apex_50k_eval", max_risk_per_trade: 300, max_trades_per_day: 6 },
    { account_key: "apex_150k_funded", max_risk_per_trade: 450 },
  ],
  intentional_violation_markers: {
    trades_with_dollar_risk_over_cap: "dollar_risk > max_risk_per_trade",
    trades_with_followed_plan_false: "followed_plan=false",
    sample_rule_ids: [
      "max_risk_per_trade",
      "max_trades_per_day",
      "daily_loss_limit",
      "min_acceptable_rr",
      "consecutive_loss_pause",
    ],
  },
  copy_trading_groups: [
    {
      id: "copy_mirror_personal_to_funded",
      label: "Mirror Personal → Funded + Sim",
      leader_account_key: "personal_live",
      follower_account_keys: ["apex_50k_funded", "practice_sim"],
      mirrored_trade_count: 11,
    },
  ],
}

export function classifyPnl(pnl) {
  if (pnl == null || !Number.isFinite(pnl)) return "unknown"
  if (Math.abs(pnl) <= BREAKEVEN_ABS_PNL) return "breakeven"
  if (pnl > 0) return "win"
  return "loss"
}

export function aggregateMetrics(trades, label) {
  const priced = trades.filter((t) => t.pnl != null && Number.isFinite(t.pnl))
  const wins = priced.filter((t) => t.pnl > BREAKEVEN_ABS_PNL)
  const losses = priced.filter((t) => t.pnl < -BREAKEVEN_ABS_PNL)
  const breakeven = priced.filter((t) => classifyPnl(t.pnl) === "breakeven")

  const grossProfit = round2(wins.reduce((s, t) => s + t.pnl, 0))
  const grossLoss = round2(losses.reduce((s, t) => s + t.pnl, 0))
  const netPnl = round2(priced.reduce((s, t) => s + t.pnl, 0))

  const winRate = priced.length ? round2((wins.length / priced.length) * 100) : null

  const avgWin = wins.length ? round2(grossProfit / wins.length) : null
  const avgLoss = losses.length ? round2(grossLoss / losses.length) : null
  const avgTrade = priced.length ? round2(netPnl / priced.length) : null

  const profitFactor =
    grossLoss === 0 ? (grossProfit > 0 ? null : 0) : round2(grossProfit / Math.abs(grossLoss))

  const rrRows = trades.filter((t) => t.realized_rr != null)
  const avgRealizedRr = rrRows.length
    ? round2(rrRows.reduce((s, t) => s + t.realized_rr, 0) / rrRows.length)
    : null
  const targetRows = trades.filter((t) => t.rr_target != null)
  const avgTargetRr = targetRows.length
    ? round2(targetRows.reduce((s, t) => s + t.rr_target, 0) / targetRows.length)
    : null
  const maxRrRows = trades.filter((t) => t.max_rr_reached != null)
  const avgMaxRr = maxRrRows.length
    ? round2(maxRrRows.reduce((s, t) => s + t.max_rr_reached, 0) / maxRrRows.length)
    : null

  const pointRows = trades.filter((t) => t.points != null)
  const avgPoints = pointRows.length
    ? round4(pointRows.reduce((s, t) => s + t.points, 0) / pointRows.length)
    : null

  const holdRows = trades.filter((t) => t.duration_minutes != null)
  const avgHoldMin = holdRows.length
    ? round2(holdRows.reduce((s, t) => s + t.duration_minutes, 0) / holdRows.length)
    : null

  let peak = 0
  let equity = 0
  let maxDd = 0
  const sorted = [...priced].sort((a, b) => new Date(a.exit_time) - new Date(b.exit_time))
  for (const t of sorted) {
    equity += t.pnl
    peak = Math.max(peak, equity)
    maxDd = Math.max(maxDd, peak - equity)
  }

  const best = priced.length
    ? priced.reduce((a, b) => (a.pnl >= b.pnl ? a : b))
    : null
  const worst = priced.length
    ? priced.reduce((a, b) => (a.pnl <= b.pnl ? a : b))
    : null

  const ruleEval = trades.filter((t) => t.dollar_risk != null)
  const ruleViolations = trades.filter((t) => t.intentional_rule_violation)

  return {
    scope: label,
    total_trades: trades.length,
    priced_trades: priced.length,
    wins: wins.length,
    losses: losses.length,
    breakeven_trades: breakeven.length,
    win_rate_pct: winRate,
    gross_profit: grossProfit,
    gross_loss: grossLoss,
    net_pnl: netPnl,
    avg_win: avgWin,
    avg_loss: avgLoss,
    avg_trade_pnl: avgTrade,
    profit_factor: profitFactor,
    expectancy: avgTrade,
    avg_realized_rr: avgRealizedRr,
    avg_targeted_rr: avgTargetRr,
    avg_max_rr_reached: avgMaxRr,
    avg_points: avgPoints,
    avg_holding_minutes: avgHoldMin,
    max_drawdown: round2(maxDd),
    best_trade_pnl: best?.pnl ?? null,
    worst_trade_pnl: worst?.pnl ?? null,
    rule_compliance_evaluable: ruleEval.length,
    rule_violations_flagged: ruleViolations.length,
    rule_compliance_rate_pct:
      ruleEval.length > 0
        ? round2(
            ((ruleEval.length - ruleViolations.filter((t) => t.dollar_risk != null).length) /
              ruleEval.length) *
              100
          )
        : null,
  }
}

export function groupBy(trades, keyFn) {
  const map = new Map()
  for (const t of trades) {
    const k = keyFn(t)
    if (!map.has(k)) map.set(k, [])
    map.get(k).push(t)
  }
  return map
}

export function parseAsOfEt() {
  return new Date(CALC_REF_TIMESTAMP)
}

export function filterTradesByTimeframe(trades, timeframeKey, asOf = parseAsOfEt()) {
  const asOfEt = asOf
  const y = asOfEt.getFullYear()
  const m = asOfEt.getMonth()
  const d = asOfEt.getDate()
  const startOfToday = new Date(asOfEt)
  startOfToday.setHours(0, 0, 0, 0)

  function inRange(start, end) {
    return trades.filter((t) => {
      const et = new Date(t.entry_time)
      return et >= start && et <= end
    })
  }

  const end = asOfEt
  let start
  switch (timeframeKey) {
    case "today":
      start = startOfToday
      return inRange(start, end)
    case "yesterday": {
      const ys = new Date(startOfToday)
      ys.setDate(ys.getDate() - 1)
      const ye = new Date(startOfToday)
      ye.setMilliseconds(-1)
      return inRange(ys, ye)
    }
    case "last_7_days":
      start = new Date(asOfEt)
      start.setDate(start.getDate() - 6)
      start.setHours(0, 0, 0, 0)
      return inRange(start, end)
    case "last_30_days":
      start = new Date(asOfEt)
      start.setDate(start.getDate() - 29)
      start.setHours(0, 0, 0, 0)
      return inRange(start, end)
    case "last_60_days":
      start = new Date(asOfEt)
      start.setDate(start.getDate() - 59)
      start.setHours(0, 0, 0, 0)
      return inRange(start, end)
    case "last_90_days":
      start = new Date(asOfEt)
      start.setDate(start.getDate() - 89)
      start.setHours(0, 0, 0, 0)
      return inRange(start, end)
    case "last_120_days":
      start = new Date(asOfEt)
      start.setDate(start.getDate() - 119)
      start.setHours(0, 0, 0, 0)
      return inRange(start, end)
    case "this_month":
      start = new Date(y, m, 1)
      return inRange(start, end)
    case "last_month":
      start = new Date(y, m - 1, 1)
      return inRange(start, new Date(y, m, 0, 23, 59, 59, 999))
    case "this_year":
      start = new Date(y, 0, 1)
      return inRange(start, end)
    case "all_time":
      return trades
    default:
      if (timeframeKey.startsWith("month:")) {
        const [, ym] = timeframeKey.split(":")
        const [yy, mm] = ym.split("-").map(Number)
        start = new Date(yy, mm - 1, 1)
        const mend = new Date(yy, mm, 0, 23, 59, 59, 999)
        return inRange(start, mend)
      }
      return trades
  }
}

export function filterByAccountScope(trades, scope) {
  if (scope === "all_accounts") return trades
  if (scope === "live") return trades.filter((t) => t.account_mode === "Live")
  if (scope === "funded")
    return trades.filter((t) => t.account_mode === "Funded")
  if (scope === "evaluation")
    return trades.filter((t) => t.account_mode === "Evaluation")
  if (scope === "long") return trades.filter((t) => t.direction === "Long")
  if (scope === "short") return trades.filter((t) => t.direction === "Short")
  if (ACCOUNTS.some((a) => a.key === scope)) return trades.filter((t) => t.account_key === scope)
  return trades
}

export function buildCalendarRows(trades, periodStart, periodEnd) {
  const days = allCalendarDays(periodStart, periodEnd)
  let cum = 0
  const rows = []
  for (const date of days) {
    const dayTrades = trades.filter((t) => t.trade_date === date)
    const priced = dayTrades.filter((t) => t.pnl != null)
    const wins = priced.filter((t) => t.pnl > BREAKEVEN_ABS_PNL).length
    const losses = priced.filter((t) => t.pnl < -BREAKEVEN_ABS_PNL).length
    const be = priced.length - wins - losses
    const net = round2(priced.reduce((s, t) => s + t.pnl, 0))
    cum = round2(cum + net)
    const rr = priced.filter((t) => t.realized_rr != null)
    const avgRr = rr.length ? round2(rr.reduce((s, t) => s + t.realized_rr, 0) / rr.length) : null
    const pts = priced.filter((t) => t.points != null)
    const sumPts = pts.length ? round4(pts.reduce((s, t) => s + t.points, 0)) : null
    rows.push({
      date,
      trading_day_assignment: date,
      trade_count: dayTrades.length,
      wins,
      losses,
      breakeven: be,
      daily_pnl: net,
      win_rate_pct: priced.length ? round2((wins / priced.length) * 100) : null,
      avg_realized_rr: avgRr,
      points_sum: sumPts,
      cumulative_pnl: cum,
    })
  }
  return rows
}

export function buildEquityCurve(trades) {
  const priced = [...trades]
    .filter((t) => t.pnl != null)
    .sort((a, b) => new Date(a.exit_time) - new Date(b.exit_time))
  let cum = 0
  let peak = 0
  return priced.map((t, i) => {
    cum = round2(cum + t.pnl)
    peak = Math.max(peak, cum)
    return {
      sequence: i + 1,
      exit_time: t.exit_time,
      trade_id: t.trade_id,
      trade_pnl: t.pnl,
      cumulative_pnl: cum,
      drawdown_from_peak: round2(peak - cum),
    }
  })
}

export function psychologyAggregates(trades, checkIns) {
  const withPsych = trades.filter((t) => t.conviction != null)
  const avgConv =
    withPsych.length > 0
      ? round2(withPsych.reduce((s, t) => s + t.conviction, 0) / withPsych.length)
      : null
  const execRows = trades.filter((t) => t.execution_quality != null)
  const avgExec =
    execRows.length > 0
      ? round2(execRows.reduce((s, t) => s + t.execution_quality, 0) / execRows.length)
      : null
  const planRows = trades.filter((t) => t.followed_plan != null)
  const planPct =
    planRows.length > 0
      ? round2((planRows.filter((t) => t.followed_plan).length / planRows.length) * 100)
      : null

  const ci = checkIns.filter((c) => !c.incomplete)
  const avgSleep =
    ci.length > 0 ? round2(ci.reduce((s, c) => s + c.sleep_hours, 0) / ci.length) : null
  const avgStress =
    ci.length > 0 ? round2(ci.reduce((s, c) => s + c.stress_level, 0) / ci.length) : null

  const tradeDays = new Set(trades.map((t) => t.trade_date))
  const checkInDays = new Set(ci.map((c) => c.check_in_date))
  let matched = 0
  for (const d of tradeDays) if (checkInDays.has(d)) matched++

  return {
    psychology_coverage_trades_pct: round2((withPsych.length / Math.max(trades.length, 1)) * 100),
    avg_conviction: avgConv,
    avg_execution_quality: avgExec,
    plan_adherence_pct: planPct,
    check_in_count: checkIns.length,
    complete_check_in_count: ci.length,
    matched_trading_days: matched,
    avg_sleep_hours: avgSleep,
    avg_stress_level: avgStress,
  }
}

export function buildFilterMatrix(trades) {
  const timeframes = [
    "today",
    "yesterday",
    "this_month",
    "last_month",
    "last_7_days",
    "last_30_days",
    "last_60_days",
    "last_90_days",
    "last_120_days",
    "this_year",
    "all_time",
  ]
  const { PERIOD_START, PERIOD_END } = periodBounds()
  for (
    let d = new Date(`${PERIOD_START.slice(0, 7)}-01T12:00:00Z`);
    d <= new Date(`${PERIOD_END}T12:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + 1)
  ) {
    const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`
    timeframes.push(`month:${ym}`)
  }

  const scopes = [
    "all_accounts",
    "live",
    "funded",
    "evaluation",
    "long",
    "short",
    ...ACCOUNTS.map((a) => a.key),
  ]

  const rows = []
  for (const tf of timeframes) {
    const tfTrades = filterTradesByTimeframe(trades, tf)
    for (const scope of scopes) {
      const subset = filterByAccountScope(tfTrades, scope)
      const m = aggregateMetrics(subset, `${tf}|${scope}`)
      rows.push({
        timeframe: tf,
        account_scope: scope,
        ...m,
      })
    }
  }
  return rows
}

export function buildVerificationChecklist(trades, filterMatrix) {
  const keyMetrics = [
    "total_trades",
    "net_pnl",
    "win_rate_pct",
    "profit_factor",
    "max_drawdown",
  ]
  const samples = filterMatrix.filter(
    (r) =>
      r.account_scope === "all_accounts" &&
      ["all_time", "last_30_days", "last_90_days", "this_month"].includes(r.timeframe)
  )
  const rows = []
  for (const s of samples) {
    for (const metric of keyMetrics) {
      rows.push({
        page: "Dashboard",
        section: "Headline KPIs",
        metric,
        timeframe: s.timeframe,
        account_scope: s.account_scope,
        account_mode: "default",
        expected_raw_value: s[metric],
        expected_displayed_value: s[metric],
        formula_ref: "scripts/analytics-reference/core.mjs aggregateMetrics",
        actual_website_value: "",
        difference_formula: "=IF(H2=\"\",\"\",H2-G2)",
        pass_fail: "",
        notes: "Fill actual_website_value during manual QA",
      })
    }
  }
  rows.push({
    page: "Trades",
    section: "List count",
    metric: "total_trades",
    timeframe: "all_time",
    account_scope: "all_accounts",
    account_mode: "default",
    expected_raw_value: trades.length,
    expected_displayed_value: trades.length,
    formula_ref: "count reference-trades",
    actual_website_value: "",
    difference_formula: "",
    pass_fail: "",
    notes: "",
  })
  return rows
}

export const METRIC_DEFINITIONS = [
  {
    metric: "win_rate_pct",
    definition: "wins / priced_trades; break-even trades in denominator",
    rounding: "2 dp display",
  },
  {
    metric: "net_pnl",
    definition: "Sum of finite trade pnl; commissions not subtracted separately in reference (pnl net of fees as stored)",
    rounding: "2 dp currency",
  },
  {
    metric: "avg_realized_rr",
    definition: "Mean of realized_rr where not null; null rows excluded (not zero)",
    rounding: "2 dp",
  },
  {
    metric: "max_drawdown",
    definition: "Peak-to-trough on cumulative priced P&L ordered by exit_time",
    rounding: "2 dp",
  },
  {
    metric: "calendar_day",
    definition: "ET civil date of entry_time (analyticsCalendarDay parity target)",
    rounding: "n/a",
  },
  {
    metric: "copy_trades",
    definition: "Each copy row counts as its own trade unless app rollup says otherwise — VERIFY",
    rounding: "n/a",
  },
]

export function buildSeedManifest(trades, checkIns) {
  return {
    seed_id: SEED_ID,
    namespace: DB_SEED_NAMESPACE,
    reference_namespace: NAMESPACE,
    target_user: TARGET_USER,
    environment: "staging",
    staging_project_ref: STAGING_REF,
    generated_at: new Date().toISOString(),
    reference_as_of: REFERENCE_AS_OF,
    calc_ref_timestamp: CALC_REF_TIMESTAMP,
    prng_seed: PRNG_SEED,
    period: periodBounds(),
    record_counts: {
      trades: trades.length,
      check_ins: checkIns.length,
      accounts: ACCOUNTS.length,
    },
    fingerprints_prefix: `${DB_SEED_NAMESPACE}:trade:`,
    cleanup_command: `SEED_TEST_TRADING_CONFIRM=yes npm run staging:seed-test-trading-account -- cleanup --user-id "${TARGET_USER.userId}" --email "${TARGET_USER.email}" --seed-id "${SEED_ID}"`,
  }
}