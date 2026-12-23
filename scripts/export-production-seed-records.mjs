#!/usr/bin/env node
/**
 * Export namespaced seed rows from production Supabase into CSV (service role).
 */
import { createClient } from "@supabase/supabase-js"
import { mkdirSync, writeFileSync, readFileSync } from "node:fs"
import { resolve, dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import {
  PRODUCTION_REF,
  SEED_ID,
  TARGET_USER,
  toCsv,
  calendarDay,
  legacyTradingDayKey,
} from "./analytics-reference/core.mjs"

const NAMESPACE = `test_trading_seed:${SEED_ID}`
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const envPath = resolve(root, ".env.local")
const outDir =
  process.env.ANALYTICS_REF_OUT_DIR ??
  join(root, "docs", "analytics-reference", "4-month-benchmark", "production-export")

function loadEnv() {
  const text = readFileSync(envPath, "utf8")
  for (const line of text.split("\n")) {
    if (!line || line.startsWith("#") || !line.includes("=")) continue
    const i = line.indexOf("=")
    const k = line.slice(0, i)
    let v = line.slice(i + 1)
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1)
    }
    if (!(k in process.env)) process.env[k] = v
  }
}

function assertProduction() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
  if (!url.includes(PRODUCTION_REF)) {
    throw new Error(`NEXT_PUBLIC_SUPABASE_URL must be production ${PRODUCTION_REF}`)
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY required")
  }
}

async function fetchAll(supabase, table, filter) {
  const pageSize = 500
  let from = 0
  const rows = []
  for (;;) {
    let q = supabase.from(table).select("*").range(from, from + pageSize - 1)
    q = filter(q)
    const { data, error } = await q
    if (error) throw error
    if (!data?.length) break
    rows.push(...data)
    if (data.length < pageSize) break
    from += pageSize
  }
  return rows
}

function mapTrade(t, accountsById) {
  const acc = accountsById.get(t.account_id) ?? {}
  const entryTime = t.entry_time
  const exitTime = t.exit_time
  const durSec = t.duration_seconds
  return {
    trade_id: t.id,
    import_fingerprint: t.import_fingerprint,
    account_key: acc.slot_key ?? t.account_id,
    account_name: t.account_name ?? acc.name,
    account_category: acc.category ?? "",
    account_mode: t.mode ?? acc.mode,
    account_size: t.account_size,
    ticker: t.ticker,
    direction: t.direction,
    contracts: t.contracts,
    entry_price: t.entry_price,
    exit_price: t.exit_price,
    entry_time: entryTime,
    exit_time: exitTime,
    duration_minutes: durSec != null ? Math.round(durSec / 60) : null,
    trade_date: entryTime ? calendarDay(entryTime) : t.date,
    legacy_trading_day_et_18h: entryTime ? legacyTradingDayKey(entryTime) : "",
    session: t.session,
    strategy: t.strategy,
    pnl: t.pnl,
    commission: null,
    points: t.points,
    dollar_risk: t.dollar_risk,
    rr_target: t.rr,
    realized_rr: t.realized_rr,
    max_rr_reached: t.max_rr_reached,
    full_tp: t.full_tp,
    early_exit: t.early_exit,
    conviction: t.confidence,
    execution_quality: t.execution_rating,
    emotion: t.emotion,
    followed_plan: t.followed_plan,
    market_condition: t.market_condition,
    news_event: t.news_event,
    psychology_notes: t.psychology_notes,
  }
}

async function main() {
  loadEnv()
  assertProduction()
  mkdirSync(outDir, { recursive: true })

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false } }
  )

  const accounts = await fetchAll(supabase, "accounts", (q) =>
    q.eq("user_id", TARGET_USER.userId).like("note", `[${NAMESPACE}]%`)
  )

  const slotByName = new Map([
    ["Personal Live", "personal_live"],
    ["Apex 50K Funded", "funded_50k"],
    ["Apex 150K Funded", "funded_150k"],
    ["Apex 50K Evaluation", "eval_50k"],
    ["Practice Sim", "sim"],
  ])
  const accountsById = new Map(
    accounts.map((a) => [
      a.id,
      {
        ...a,
        slot_key: slotByName.get(a.name) ?? a.name,
      },
    ])
  )

  const tradesRaw = await fetchAll(supabase, "trades", (q) =>
    q.eq("user_id", TARGET_USER.userId).like("import_fingerprint", `${NAMESPACE}:%`)
  )

  const checkIns = await fetchAll(supabase, "trader_daily_check_ins", (q) =>
    q.eq("user_id", TARGET_USER.userId).like("notes", `[${NAMESPACE}]%`)
  )

  const trades = tradesRaw
    .map((t) => mapTrade(t, accountsById))
    .sort((a, b) => String(a.import_fingerprint).localeCompare(String(b.import_fingerprint)))

  const tradeHeaders = Object.keys(trades[0] ?? {})
  writeFileSync(join(outDir, "persisted-trades.csv"), toCsv(tradeHeaders, trades))
  writeFileSync(join(outDir, "persisted-trades.json"), JSON.stringify(trades, null, 2) + "\n")

  const checkRows = checkIns.map((c) => ({
    check_in_id: c.id,
    check_in_date: c.check_in_date,
    sleep_hours: c.sleep_hours,
    sleep_quality: c.sleep_quality,
    morning_rating: c.morning_rating,
    stress_level: c.stress_level,
    energy_level: c.energy_level,
    focus_level: c.focus_level,
    notes: c.notes,
  }))
  writeFileSync(
    join(outDir, "persisted-daily-checkins.csv"),
    toCsv(Object.keys(checkRows[0] ?? {}), checkRows)
  )

  const payoutCycles = await fetchAll(supabase, "account_payout_cycles", (q) =>
    q.eq("user_id", TARGET_USER.userId).like("note", `[${NAMESPACE}]%`)
  )
  const payoutEntries = await fetchAll(supabase, "account_payout_entries", (q) =>
    q.eq("user_id", TARGET_USER.userId).like("note", `[${NAMESPACE}]%`)
  )
  const propExpenses = await fetchAll(supabase, "prop_firm_expenses", (q) =>
    q.eq("user_id", TARGET_USER.userId).like("notes", `[${NAMESPACE}]%`)
  )

  writeFileSync(
    join(outDir, "persisted-accounts.json"),
    JSON.stringify(
      {
        namespace: NAMESPACE,
        user: TARGET_USER,
        accounts: accounts.map((a) => ({
          id: a.id,
          name: a.name,
          mode: a.mode,
          category: a.category,
          account_lifecycle_id: a.account_lifecycle_id,
          note: a.note,
        })),
        counts: {
          trades: trades.length,
          check_ins: checkIns.length,
          accounts: accounts.length,
          payout_cycles: payoutCycles.length,
          payout_entries: payoutEntries.length,
          prop_firm_expenses: propExpenses.length,
        },
        exported_at: new Date().toISOString(),
      },
      null,
      2
    ) + "\n"
  )

  writeFileSync(join(outDir, "persisted-payout-cycles.json"), JSON.stringify(payoutCycles, null, 2) + "\n")
  writeFileSync(join(outDir, "persisted-payout-entries.json"), JSON.stringify(payoutEntries, null, 2) + "\n")
  writeFileSync(join(outDir, "persisted-prop-expenses.json"), JSON.stringify(propExpenses, null, 2) + "\n")

  console.log(
    JSON.stringify(
      {
        outDir,
        counts: {
          trades: trades.length,
          check_ins: checkIns.length,
          payout_cycles: payoutCycles.length,
          payout_entries: payoutEntries.length,
          prop_firm_expenses: propExpenses.length,
        },
      },
      null,
      2
    )
  )
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})