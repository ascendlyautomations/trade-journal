#!/usr/bin/env node
/**
 * Production-authorized runner for scripts/seed-test-trading-account.sql
 *
 * Does NOT modify staging runner behavior. Requires:
 *   TRADETRAXS_PRODUCTION_DATABASE_URL (postgres pooler or direct)
 *   NEXT_PUBLIC_SUPABASE_URL → fobudrkniacatvilbofw
 *   SEED_TEST_TRADING_PRODUCTION_CONFIRM=yes
 *   SEED_TEST_TRADING_CONFIRM=yes
 */
import { readFileSync } from "node:fs"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { execSync } from "node:child_process"
import { extractSupabaseRefFromUrl } from "../supabase/staging/fixtures/wp000e/guard.mjs"

const PRODUCTION_REF = "fobudrkniacatvilbofw"
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const sqlPath = resolve(root, "scripts/seed-test-trading-account.sql")
const prodEnv = resolve(root, ".env.local")

function loadDotEnv(file) {
  try {
    const text = readFileSync(file, "utf8")
    for (const line of text.split("\n")) {
      if (!line || line.startsWith("#")) continue
      const i = line.indexOf("=")
      if (i < 0) continue
      const key = line.slice(0, i)
      let val = line.slice(i + 1)
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1)
      }
      if (!(key in process.env)) process.env[key] = val
    }
  } catch {
    /* optional */
  }
}

function usage() {
  console.error(`Usage:
  node scripts/run-seed-test-trading-account-production.mjs <dry_run|validate|apply|cleanup> \\
    --user-id <uuid> --email <email> [--seed-id <id>] [--print-sql]

Environment (.env.local):
  NEXT_PUBLIC_SUPABASE_URL → production ref ${PRODUCTION_REF}
  TRADETRAXS_PRODUCTION_DATABASE_URL → postgres connection (not committed)

Confirm:
  SEED_TEST_TRADING_PRODUCTION_CONFIRM=yes
  SEED_TEST_TRADING_CONFIRM=yes (apply | cleanup)
`)
}

const mode = process.argv[2]
if (!mode || !["dry_run", "validate", "apply", "cleanup"].includes(mode)) {
  usage()
  process.exit(1)
}

function arg(name) {
  const i = process.argv.indexOf(name)
  return i >= 0 ? process.argv[i + 1] : undefined
}

loadDotEnv(prodEnv)

const apiRef = extractSupabaseRefFromUrl(process.env.NEXT_PUBLIC_SUPABASE_URL)
if (apiRef !== PRODUCTION_REF) {
  console.error(`Blocked: NEXT_PUBLIC_SUPABASE_URL must be production ref ${PRODUCTION_REF}`)
  process.exit(1)
}

const userId = arg("--user-id") ?? process.env.SEED_TEST_USER_ID
const email = arg("--email") ?? process.env.SEED_TEST_EXPECTED_EMAIL
const seedId = arg("--seed-id") ?? process.env.SEED_TEST_SEED_ID ?? "analytics-reference-4mo-001"

if (!userId || !email) {
  console.error("Required: --user-id and --email")
  process.exit(1)
}

if (process.env.SEED_TEST_TRADING_PRODUCTION_CONFIRM !== "yes") {
  console.error("Set SEED_TEST_TRADING_PRODUCTION_CONFIRM=yes for production seed operations.")
  process.exit(1)
}

if ((mode === "apply" || mode === "cleanup") && process.env.SEED_TEST_TRADING_CONFIRM !== "yes") {
  console.error("Set SEED_TEST_TRADING_CONFIRM=yes to run apply/cleanup on production.")
  process.exit(1)
}

const tradeCount = process.env.SEED_TEST_TRADE_COUNT ?? "480"
const checkInCount = process.env.SEED_TEST_CHECK_IN_COUNT ?? "66"
const monthsBack = process.env.SEED_TEST_MONTHS_BACK ?? "4"
/** Free-tier production test accounts cannot insert prop-firm expenses without TraxPro. */
const payoutCount = process.env.SEED_TEST_PAYOUT_COUNT ?? "0"
const expenseCount = process.env.SEED_TEST_EXPENSE_COUNT ?? "0"
const psychCoverage = process.env.SEED_TEST_PSYCH_COVERAGE ?? "0.97"
const randomSeed = process.env.SEED_TEST_RANDOM_SEED ?? "0.20251222"

export function buildProductionSeedSql(modeArg) {
  const prelude = `
SET client_min_messages TO NOTICE;
SELECT set_config('tradetraxs.seed.project_ref', '${PRODUCTION_REF}', false);
SELECT set_config('tradetraxs.seed.production_authorized', 'true', false);
SELECT set_config('tradetraxs.seed.guarded_runner', 'true', false);
SELECT set_config('tradetraxs.seed.user_id', '${userId}', false);
SELECT set_config('tradetraxs.seed.expected_email', '${email.replace(/'/g, "''")}', false);
SELECT set_config('tradetraxs.seed.seed_id', '${seedId.replace(/'/g, "''")}', false);
SELECT set_config('tradetraxs.seed.run_mode', '${modeArg}', false);
SELECT set_config('tradetraxs.seed.trade_count', '${tradeCount}', false);
SELECT set_config('tradetraxs.seed.check_in_count', '${checkInCount}', false);
SELECT set_config('tradetraxs.seed.months_back', '${monthsBack}', false);
SELECT set_config('tradetraxs.seed.payout_count', '${payoutCount}', false);
SELECT set_config('tradetraxs.seed.expense_count', '${expenseCount}', false);
SELECT set_config('tradetraxs.seed.psych_coverage', '${psychCoverage}', false);
SELECT set_config('tradetraxs.seed.random_seed', '${randomSeed}', false);
`
  const body = readFileSync(sqlPath, "utf8")
  return `${prelude}\n${body}`
}

if (process.argv.includes("--print-sql")) {
  process.stdout.write(buildProductionSeedSql(mode))
  process.exit(0)
}

const dbUrl = process.env.TRADETRAXS_PRODUCTION_DATABASE_URL
if (!dbUrl?.includes(PRODUCTION_REF)) {
  console.error(
    "TRADETRAXS_PRODUCTION_DATABASE_URL must include production ref (use --print-sql with Supabase SQL/MCP if unset)."
  )
  process.exit(1)
}

const combined = buildProductionSeedSql(mode)
console.error(`[seed-test-trading:production] mode=${mode} user=${userId} seed_id=${seedId}`)

try {
  execSync(`psql "${dbUrl}" -v ON_ERROR_STOP=1`, {
    input: combined,
    stdio: ["pipe", "inherit", "inherit"],
    env: process.env,
  })
} catch (e) {
  process.exit(typeof e.status === "number" ? e.status : 1)
}