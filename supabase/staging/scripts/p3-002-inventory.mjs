#!/usr/bin/env node
/**
 * P3-002 dry-run inventory — fixture date ranges (staging read-only).
 */
import { execSync } from "node:child_process"
import { loadStagingDotEnv } from "./lib/load-staging-env.mjs"
import { assertWp000eEnv } from "../fixtures/wp000e/guard.mjs"
import { buildRefreshPackage } from "../fixtures/p3-002/build-refresh-sql.mjs"

loadStagingDotEnv()
process.env.TRADETRAXS_ENV = "staging"
assertWp000eEnv()

const dbUrl = process.env.TRADETRAXS_STAGING_DATABASE_URL
const inventorySql =
  "SELECT json_build_object(" +
  "'trades_wp000e', json_build_object(" +
  "'count', (SELECT count(*)::int FROM public.trades WHERE import_fingerprint LIKE 'wp000e:v1:%')," +
  "'min_trade_date', (SELECT min(trade_date)::text FROM public.trades WHERE import_fingerprint LIKE 'wp000e:v1:%')," +
  "'max_trade_date', (SELECT max(trade_date)::text FROM public.trades WHERE import_fingerprint LIKE 'wp000e:v1:%')," +
  "'total_pnl', (SELECT round(coalesce(sum(pnl),0)::numeric,2) FROM public.trades WHERE import_fingerprint LIKE 'wp000e:v1:%')" +
  ")," +
  "'trades_wp000f', json_build_object(" +
  "'count', (SELECT count(*)::int FROM public.trades WHERE import_fingerprint LIKE 'wp000f:v1:%')," +
  "'min_trade_date', (SELECT min(trade_date)::text FROM public.trades WHERE import_fingerprint LIKE 'wp000f:v1:%')," +
  "'max_trade_date', (SELECT max(trade_date)::text FROM public.trades WHERE import_fingerprint LIKE 'wp000f:v1:%')" +
  ")," +
  "'notifications_fixture', json_build_object(" +
  "'count', (SELECT count(*)::int FROM public.notifications WHERE message LIKE '%[wp000e:v1]%' OR message LIKE '%[wp000f:v1]%')," +
  "'min_created', (SELECT min(created_at)::text FROM public.notifications WHERE message LIKE '%[wp000e:v1]%' OR message LIKE '%[wp000f:v1]%')," +
  "'max_created', (SELECT max(created_at)::text FROM public.notifications WHERE message LIKE '%[wp000e:v1]%' OR message LIKE '%[wp000f:v1]%')" +
  ")," +
  "'direct_messages_fixture', json_build_object(" +
  "'count', (SELECT count(*)::int FROM public.direct_messages WHERE content LIKE '%[wp000e:v1]%' OR content LIKE '%[wp000f:v1]%')," +
  "'min_created', (SELECT min(created_at)::text FROM public.direct_messages WHERE content LIKE '%[wp000e:v1]%' OR content LIKE '%[wp000f:v1]%')," +
  "'max_created', (SELECT max(created_at)::text FROM public.direct_messages WHERE content LIKE '%[wp000e:v1]%' OR content LIKE '%[wp000f:v1]%')" +
  ")," +
  "'non_fixture_trades', (SELECT count(*)::int FROM public.trades WHERE import_fingerprint IS NOT NULL AND import_fingerprint NOT LIKE 'wp000e:v1:%' AND import_fingerprint NOT LIKE 'wp000f:v1:%')" +
  ");"

const before = JSON.parse(
  execSync(`psql "$TRADETRAXS_STAGING_DATABASE_URL" -X -t -A -c ${JSON.stringify(inventorySql)}`, {
    encoding: "utf8",
    env: { ...process.env, TRADETRAXS_STAGING_DATABASE_URL: dbUrl },
  }).trim()
)

const maxDate = before.trades_wp000e?.max_trade_date
const pkg = buildRefreshPackage(maxDate)

const report = {
  package: "p3-002-inventory",
  project_ref: "vasclfbyzwlhngbiwiaq",
  before,
  planned: {
    reference_date: pkg.plan.reference_date,
    journal_start: pkg.plan.journal_start,
    journal_end: pkg.plan.journal_end,
    shift_days: pkg.shiftDays,
    skip_apply: pkg.skipApply,
  },
  safety: {
    non_fixture_trades_excluded: before.non_fixture_trades,
  },
}

console.log(JSON.stringify(report, null, 2))
process.exit(0)