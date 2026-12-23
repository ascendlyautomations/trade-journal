#!/usr/bin/env node
/**
 * Namespaced withdrawals (payout cycles + live entries) and prop firm expenses
 * for the production analytics benchmark account. Service-role only.
 *
 * SEED_TEST_TRADING_PRODUCTION_CONFIRM=yes
 * SEED_TEST_TRADING_CONFIRM=yes
 * SEED_FINANCIALS_CONFIRM=yes
 */
import { createHash } from "node:crypto"
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"

const PRODUCTION_REF = "fobudrkniacatvilbofw"
const TARGET = {
  email: "bruh@gmail.com",
  userId: "65447cf3-ef6c-43c5-a4ad-9f5843214977",
}
const SEED_ID = process.env.SEED_TEST_SEED_ID ?? "analytics-reference-4mo-001"
const NAMESPACE = `test_trading_seed:${SEED_ID}`
const NOTE_PREFIX = `[${NAMESPACE}]`

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")

function loadEnv() {
  const text = readFileSync(resolve(root, ".env.local"), "utf8")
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

function detUuid(key) {
  const h = createHash("md5").update(`${NAMESPACE}:${key}`).digest("hex")
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`
}

/** 12 withdrawals: 8 funded cycles + 4 live ledger entries. No eval/sim. */
const PAYOUT_SPECS = [
  { key: "payout:001", kind: "cycle", slot: "funded_50k", ended: "2026-09-05", amount: 1250, cycle: 1 },
  { key: "payout:002", kind: "cycle", slot: "funded_150k", ended: "2026-08-30", amount: 2100, cycle: 1 },
  { key: "payout:003", kind: "entry", slot: "personal_live", date: "2026-09-15", amount: 750 },
  { key: "payout:004", kind: "cycle", slot: "funded_50k", ended: "2026-09-28", amount: 980, cycle: 2 },
  { key: "payout:005", kind: "entry", slot: "personal_live", date: "2026-10-22", amount: 1200 },
  { key: "payout:006", kind: "cycle", slot: "funded_50k", ended: "2026-10-18", amount: 1425, cycle: 3 },
  { key: "payout:007", kind: "cycle", slot: "funded_150k", ended: "2026-10-30", amount: 2450, cycle: 2 },
  { key: "payout:008", kind: "entry", slot: "personal_live", date: "2026-11-19", amount: 600 },
  { key: "payout:009", kind: "cycle", slot: "funded_50k", ended: "2026-11-08", amount: 1100, cycle: 4 },
  { key: "payout:010", kind: "cycle", slot: "funded_150k", ended: "2026-12-05", amount: 1890, cycle: 3 },
  { key: "payout:011", kind: "cycle", slot: "funded_50k", ended: "2026-12-12", amount: 1675, cycle: 5 },
  { key: "payout:012", kind: "entry", slot: "personal_live", date: "2026-12-18", amount: 950 },
]

/** 30 expenses — uneven months, mixed categories (prop_firm + trading_tools). */
const EXPENSE_SPECS = [
  { key: "expense:001", date: "2026-08-25", firm: "Apex Trader Funding", type: "evaluation_purchase", cost: 167, qty: 1, slot: "eval_50k", kind: "prop_firm" },
  { key: "expense:002", date: "2026-08-26", firm: "Apex Trader Funding", type: "evaluation_purchase", cost: 167, qty: 1, slot: "eval_50k", kind: "prop_firm" },
  { key: "expense:003", date: "2026-08-28", firm: "Tradovate", type: "other", cost: 49, qty: 1, slot: null, kind: "trading_tools", category: "Trading platform" },
  { key: "expense:004", date: "2026-09-02", firm: "Apex Trader Funding", type: "activation_fee", cost: 85, qty: 1, slot: "funded_50k", kind: "prop_firm" },
  { key: "expense:005", date: "2026-09-10", firm: "Apex Trader Funding", type: "reset_fee", cost: 80, qty: 1, slot: "eval_50k", kind: "prop_firm" },
  { key: "expense:006", date: "2026-09-18", firm: "CME Data", type: "other", cost: 32, qty: 1, slot: null, kind: "trading_tools", category: "Market data" },
  { key: "expense:007", date: "2026-09-25", firm: "Apex Trader Funding", type: "subscription_renewal", cost: 99, qty: 1, slot: null, kind: "prop_firm", recurrence: "monthly" },
  { key: "expense:008", date: "2026-10-03", firm: "Apex Trader Funding", type: "activation_fee", cost: 85, qty: 1, slot: "funded_150k", kind: "prop_firm" },
  { key: "expense:009", date: "2026-10-08", firm: "Apex Trader Funding", type: "reset_fee", cost: 80, qty: 2, slot: "eval_50k", kind: "prop_firm" },
  { key: "expense:010", date: "2026-10-14", firm: "Bookmap", type: "other", cost: 39, qty: 1, slot: null, kind: "trading_tools", category: "Trading platform" },
  { key: "expense:011", date: "2026-10-20", firm: "Apex Trader Funding", type: "subscription_renewal", cost: 99, qty: 1, slot: null, kind: "prop_firm", recurrence: "monthly" },
  { key: "expense:012", date: "2026-10-27", firm: "TradeTraxs Pro", type: "other", cost: 29.99, qty: 1, slot: null, kind: "business", category: "Software" },
  { key: "expense:013", date: "2026-11-01", firm: "Apex Trader Funding", type: "evaluation_purchase", cost: 167, qty: 1, slot: "eval_50k", kind: "prop_firm" },
  { key: "expense:014", date: "2026-11-06", firm: "Apex Trader Funding", type: "reset_fee", cost: 80, qty: 1, slot: "funded_50k", kind: "prop_firm" },
  { key: "expense:015", date: "2026-11-11", firm: "CME Data", type: "other", cost: 32, qty: 1, slot: null, kind: "trading_tools", category: "Market data" },
  { key: "expense:016", date: "2026-11-15", firm: "Apex Trader Funding", type: "subscription_renewal", cost: 99, qty: 1, slot: null, kind: "prop_firm", recurrence: "monthly" },
  { key: "expense:017", date: "2026-11-22", firm: "TradingView", type: "other", cost: 24.95, qty: 1, slot: null, kind: "trading_tools", category: "Trading platform" },
  { key: "expense:018", date: "2026-11-28", firm: "Apex Trader Funding", type: "other", cost: 45, qty: 1, slot: "funded_150k", kind: "prop_firm", notes: "Data fee pass-through" },
  { key: "expense:019", date: "2026-12-02", firm: "Apex Trader Funding", type: "reset_fee", cost: 80, qty: 1, slot: "eval_50k", kind: "prop_firm" },
  { key: "expense:020", date: "2026-12-05", firm: "Apex Trader Funding", type: "subscription_renewal", cost: 99, qty: 1, slot: null, kind: "prop_firm", recurrence: "monthly" },
  { key: "expense:021", date: "2026-12-08", firm: "Tradovate", type: "other", cost: 49, qty: 1, slot: null, kind: "trading_tools", category: "Trading platform" },
  { key: "expense:022", date: "2026-12-10", firm: "Apex Trader Funding", type: "activation_fee", cost: 85, qty: 1, slot: "funded_50k", kind: "prop_firm" },
  { key: "expense:023", date: "2026-12-12", firm: "Apex Trader Funding", type: "evaluation_purchase", cost: 167, qty: 1, slot: "eval_50k", kind: "prop_firm" },
  { key: "expense:024", date: "2026-12-14", firm: "Misc", type: "other", cost: 18.5, qty: 1, slot: null, kind: "other", category: "Office" },
  { key: "expense:025", date: "2026-12-15", firm: "Apex Trader Funding", type: "reset_fee", cost: 80, qty: 3, slot: "funded_150k", kind: "prop_firm" },
  { key: "expense:026", date: "2026-12-16", firm: "CME Data", type: "other", cost: 32, qty: 1, slot: null, kind: "trading_tools", category: "Market data" },
  { key: "expense:027", date: "2026-12-17", firm: "Apex Trader Funding", type: "subscription_renewal", cost: 49, qty: 2, slot: null, kind: "prop_firm" },
  { key: "expense:028", date: "2026-12-18", firm: "Apex Trader Funding", type: "other", cost: 25, qty: 1, slot: "funded_50k", kind: "prop_firm" },
  { key: "expense:029", date: "2026-12-20", firm: "Bookmap", type: "other", cost: 39, qty: 1, slot: null, kind: "trading_tools", category: "Trading platform" },
  { key: "expense:030", date: "2026-12-21", firm: "Apex Trader Funding", type: "evaluation_purchase", cost: 167, qty: 1, slot: "eval_50k", kind: "prop_firm" },
]

const SLOT_BY_NAME = new Map([
  ["Personal Live", "personal_live"],
  ["Apex 50K Funded", "funded_50k"],
  ["Apex 150K Funded", "funded_150k"],
  ["Apex 50K Evaluation", "eval_50k"],
  ["Practice Sim", "sim"],
])

const mode = process.argv[2] ?? "dry_run"
if (!["dry_run", "apply", "cleanup"].includes(mode)) {
  console.error("Usage: node scripts/seed-production-benchmark-financials.mjs <dry_run|apply|cleanup>")
  process.exit(1)
}

if (
  (mode === "apply" || mode === "cleanup") &&
  (process.env.SEED_TEST_TRADING_PRODUCTION_CONFIRM !== "yes" ||
    process.env.SEED_TEST_TRADING_CONFIRM !== "yes" ||
    process.env.SEED_FINANCIALS_CONFIRM !== "yes")
) {
  console.error(
    "Set SEED_TEST_TRADING_PRODUCTION_CONFIRM=yes SEED_TEST_TRADING_CONFIRM=yes SEED_FINANCIALS_CONFIRM=yes"
  )
  process.exit(1)
}

loadEnv()
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url?.includes(PRODUCTION_REF) || !key) throw new Error("Production .env.local missing")

const admin = createClient(url, key, { auth: { persistSession: false } })

const { data: authUser, error: authErr } = await admin.auth.admin.getUserById(TARGET.userId)
if (authErr) throw authErr
if (authUser.user.email?.toLowerCase() !== TARGET.email.toLowerCase()) {
  throw new Error(`Email mismatch`)
}

const { data: accounts, error: accErr } = await admin
  .from("accounts")
  .select("id,name,mode,category")
  .eq("user_id", TARGET.userId)
  .like("note", `${NOTE_PREFIX}%`)
if (accErr) throw accErr

const accountBySlot = new Map()
for (const a of accounts ?? []) {
  const slot = SLOT_BY_NAME.get(a.name)
  if (slot) accountBySlot.set(slot, a.id)
}

function requireSlot(slot) {
  const id = accountBySlot.get(slot)
  if (!id) throw new Error(`Missing seeded account slot ${slot}`)
  return id
}

if (mode === "cleanup") {
  const { data: cycles } = await admin
    .from("account_payout_cycles")
    .select("id")
    .eq("user_id", TARGET.userId)
    .like("note", `${NOTE_PREFIX}%`)
  const { data: entries } = await admin
    .from("account_payout_entries")
    .select("id")
    .eq("user_id", TARGET.userId)
    .like("note", `${NOTE_PREFIX}%`)
  const { data: expenses } = await admin
    .from("prop_firm_expenses")
    .select("id")
    .eq("user_id", TARGET.userId)
    .like("notes", `${NOTE_PREFIX}%`)

  if (cycles?.length) {
    await admin.from("account_payout_cycles").delete().in(
      "id",
      cycles.map((c) => c.id)
    )
  }
  if (entries?.length) {
    await admin.from("account_payout_entries").delete().in(
      "id",
      entries.map((e) => e.id)
    )
  }
  if (expenses?.length) {
    await admin.from("prop_firm_expenses").delete().in(
      "id",
      expenses.map((e) => e.id)
    )
  }
  console.log(
    JSON.stringify({
      cleaned: {
        cycles: cycles?.length ?? 0,
        entries: entries?.length ?? 0,
        expenses: expenses?.length ?? 0,
      },
    })
  )
  process.exit(0)
}

const cycles = []
const entries = []
for (const p of PAYOUT_SPECS) {
  const accountId = requireSlot(p.slot)
  const id = detUuid(p.key)
  const note = `${NOTE_PREFIX} benchmark ${p.kind} ${p.key}`
  if (p.kind === "cycle") {
    const ended = `${p.ended}T16:00:00.000Z`
    const started = new Date(Date.parse(ended) - 21 * 86400000).toISOString()
    cycles.push({
      id,
      user_id: TARGET.userId,
      account_id: accountId,
      started_at: started,
      ended_at: ended,
      cycle_start_balance: p.slot === "funded_150k" ? 150000 : 50000,
      payout_amount: p.amount,
      cycle_number: p.cycle,
      note,
    })
  } else {
    entries.push({
      id,
      user_id: TARGET.userId,
      account_id: accountId,
      amount: p.amount,
      payout_date: p.date,
      note,
    })
  }
}

const expenses = EXPENSE_SPECS.map((e) => {
  const row = {
    id: detUuid(e.key),
    user_id: TARGET.userId,
    account_id: e.slot ? requireSlot(e.slot) : null,
    prop_firm_name: e.firm,
    expense_type: e.type,
    tracker_kind: e.kind,
    source: "manual",
    cost_per_account: e.cost,
    quantity: e.qty,
    date_paid: e.date,
    recurrence: e.recurrence ?? null,
    notes: `${NOTE_PREFIX} ${e.key}${e.notes ? ` — ${e.notes}` : ""}`,
    custom_category: e.category ?? null,
    project_label: null,
    payment_label: null,
  }
  return row
})

if (mode === "dry_run") {
  console.log(
    JSON.stringify(
      {
        namespace: NAMESPACE,
        cycles: cycles.length,
        entries: entries.length,
        expenses: expenses.length,
        total_withdrawal_usd:
          cycles.reduce((s, c) => s + c.payout_amount, 0) +
          entries.reduce((s, e) => s + e.amount, 0),
        funded_payout_usd: cycles.reduce((s, c) => s + c.payout_amount, 0),
        live_withdrawal_usd: entries.reduce((s, e) => s + e.amount, 0),
      },
      null,
      2
    )
  )
  process.exit(0)
}

const { error: cycErr } = await admin.from("account_payout_cycles").upsert(cycles, {
  onConflict: "id",
  ignoreDuplicates: true,
})
if (cycErr) throw cycErr
const { error: entErr } = await admin.from("account_payout_entries").upsert(entries, {
  onConflict: "id",
  ignoreDuplicates: true,
})
if (entErr) throw entErr
const { error: expErr } = await admin.from("prop_firm_expenses").upsert(expenses, {
  onConflict: "id",
  ignoreDuplicates: true,
})
if (expErr) throw expErr

const tradeCount = await admin
  .from("trades")
  .select("id", { count: "exact", head: true })
  .eq("user_id", TARGET.userId)
  .like("import_fingerprint", `${NAMESPACE}:%`)

console.log(
  JSON.stringify(
    {
      applied: { cycles: cycles.length, entries: entries.length, expenses: expenses.length },
      trades_preserved: tradeCount.count,
      totals: {
        all_withdrawals_usd:
          cycles.reduce((s, c) => s + c.payout_amount, 0) +
          entries.reduce((s, e) => s + e.amount, 0),
        prop_firm_payouts_usd: cycles.reduce((s, c) => s + c.payout_amount, 0),
        live_withdrawals_usd: entries.reduce((s, e) => s + e.amount, 0),
        expenses_usd: expenses.reduce(
          (s, e) => s + Number(e.cost_per_account) * Number(e.quantity),
          0
        ),
      },
    },
    null,
    2
  )
)