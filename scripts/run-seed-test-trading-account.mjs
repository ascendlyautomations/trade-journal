#!/usr/bin/env node
/**
 * Guarded staging runner for scripts/seed-test-trading-account.sql
 *
 * Verifies DB URL + Supabase API URL match vasclfbyzwlhngbiwiaq before any SQL.
 * Requires SEED_TEST_TRADING_CONFIRM=yes for apply and cleanup.
 */
import { readFileSync } from "node:fs"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { execSync } from "node:child_process"
import { assertWp000eEnv, extractSupabaseRefFromUrl } from "../supabase/staging/fixtures/wp000e/guard.mjs"

const STAGING_REF = "vasclfbyzwlhngbiwiaq"
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const sqlPath = resolve(root, "scripts/seed-test-trading-account.sql")
const stagingEnv = resolve(root, "supabase/staging/.env.local")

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
  node scripts/run-seed-test-trading-account.mjs <dry_run|validate|apply|cleanup> \\
    --user-id <uuid> --email <email> [--seed-id <id>]

Environment:
  supabase/staging/.env.local → TRADETRAXS_STAGING_DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL
  TRADETRAXS_ENV=staging (set automatically)
  SEED_TEST_TRADING_CONFIRM=yes (required for apply | cleanup)

Optional overrides (env):
  SEED_TEST_USER_ID, SEED_TEST_EXPECTED_EMAIL, SEED_TEST_SEED_ID
  SEED_TEST_TRADE_COUNT, SEED_TEST_CHECK_IN_COUNT
  SEED_TEST_MONTHS_BACK (default 12)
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

loadDotEnv(stagingEnv)
process.env.TRADETRAXS_ENV = "staging"
assertWp000eEnv()

const dbUrl = process.env.TRADETRAXS_STAGING_DATABASE_URL
const apiRef = extractSupabaseRefFromUrl(process.env.NEXT_PUBLIC_SUPABASE_URL)
if (apiRef !== STAGING_REF) {
  console.error(`Blocked: NEXT_PUBLIC_SUPABASE_URL ref must be ${STAGING_REF}`)
  process.exit(1)
}
if (!dbUrl.includes(STAGING_REF)) {
  console.error(`Blocked: TRADETRAXS_STAGING_DATABASE_URL must include ${STAGING_REF}`)
  process.exit(1)
}

if ((mode === "apply" || mode === "cleanup") && process.env.SEED_TEST_TRADING_CONFIRM !== "yes") {
  console.error(`Set SEED_TEST_TRADING_CONFIRM=yes to run ${mode} against staging.`)
  process.exit(1)
}

const userId = arg("--user-id") ?? process.env.SEED_TEST_USER_ID
const email = arg("--email") ?? process.env.SEED_TEST_EXPECTED_EMAIL
const seedId = arg("--seed-id") ?? process.env.SEED_TEST_SEED_ID ?? "staging-comprehensive-001"

if (!userId || !email) {
  console.error("Required: --user-id and --email (or SEED_TEST_USER_ID / SEED_TEST_EXPECTED_EMAIL)")
  process.exit(1)
}

const tradeCount = process.env.SEED_TEST_TRADE_COUNT ?? "480"
const checkInCount = process.env.SEED_TEST_CHECK_IN_COUNT ?? "180"
const monthsBack = process.env.SEED_TEST_MONTHS_BACK ?? "12"
const payoutCount = process.env.SEED_TEST_PAYOUT_COUNT ?? "12"
const expenseCount = process.env.SEED_TEST_EXPENSE_COUNT ?? "24"
const psychCoverage = process.env.SEED_TEST_PSYCH_COVERAGE ?? "0.97"
const randomSeed = process.env.SEED_TEST_RANDOM_SEED ?? "0.424242"

const prelude = `
SET client_min_messages TO NOTICE;
SELECT set_config('tradetraxs.seed.project_ref', '${STAGING_REF}', false);
SELECT set_config('tradetraxs.seed.guarded_runner', 'true', false);
SELECT set_config('tradetraxs.seed.user_id', '${userId}', false);
SELECT set_config('tradetraxs.seed.expected_email', '${email.replace(/'/g, "''")}', false);
SELECT set_config('tradetraxs.seed.seed_id', '${seedId.replace(/'/g, "''")}', false);
SELECT set_config('tradetraxs.seed.run_mode', '${mode}', false);
SELECT set_config('tradetraxs.seed.trade_count', '${tradeCount}', false);
SELECT set_config('tradetraxs.seed.check_in_count', '${checkInCount}', false);
SELECT set_config('tradetraxs.seed.months_back', '${monthsBack}', false);
SELECT set_config('tradetraxs.seed.payout_count', '${payoutCount}', false);
SELECT set_config('tradetraxs.seed.expense_count', '${expenseCount}', false);
SELECT set_config('tradetraxs.seed.psych_coverage', '${psychCoverage}', false);
SELECT set_config('tradetraxs.seed.random_seed', '${randomSeed}', false);
`

const body = readFileSync(sqlPath, "utf8")
const combined = `${prelude}\n${body}`

console.error(`[seed-test-trading] mode=${mode} user=${userId} seed_id=${seedId} ref=${STAGING_REF}`)

try {
  execSync(`psql "${dbUrl}" -v ON_ERROR_STOP=1`, {
    input: combined,
    stdio: ["pipe", "inherit", "inherit"],
    env: process.env,
  })
} catch (e) {
  process.exit(typeof e.status === "number" ? e.status : 1)
}