#!/usr/bin/env node
/**
 * Apply wp000f:v1 expansion on staging (requires WP000F_EXPAND_CONFIRM=yes).
 * Does not re-seed wp000e journal anchors.
 */
import { writeFileSync, readFileSync } from "node:fs"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { execSync } from "node:child_process"
import { assertWp000eEnv } from "../fixtures/wp000e/guard.mjs"
import { buildWp000fExpansionSql } from "../fixtures/wp000f/build-sql.mjs"
import { WP000E_SEED_NAMESPACE } from "../fixtures/wp000e/identities.mjs"

const stagingRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const fixturesRoot = resolve(stagingRoot, "fixtures/wp000f")

function loadDotEnv(file) {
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
}

loadDotEnv(resolve(stagingRoot, ".env.local"))
process.env.TRADETRAXS_ENV = "staging"
assertWp000eEnv()

if (process.env.WP000F_EXPAND_CONFIRM !== "yes") {
  console.error(
    "Set WP000F_EXPAND_CONFIRM=yes to apply wp000f expansion (separate from I2-003 approval)."
  )
  process.exit(1)
}

const before = JSON.parse(
  execSync(
    `psql "${process.env.TRADETRAXS_STAGING_DATABASE_URL}" -X -t -A -v ON_ERROR_STOP=1 -c "SELECT json_build_object(
      'trade_count', (SELECT count(*) FROM public.trades WHERE import_fingerprint LIKE '${WP000E_SEED_NAMESPACE}:%'),
      'total_pnl', (SELECT round(coalesce(sum(pnl),0)::numeric,2) FROM public.trades WHERE import_fingerprint LIKE '${WP000E_SEED_NAMESPACE}:%')
    );"`,
    { encoding: "utf8" }
  ).trim()
)

const { sql, manifest } = buildWp000fExpansionSql()
const sqlPath = resolve(fixturesRoot, ".last-apply.sql")
writeFileSync(sqlPath, sql, "utf8")

execSync(
  `psql "${process.env.TRADETRAXS_STAGING_DATABASE_URL}" -X -v ON_ERROR_STOP=1 -f "${sqlPath}"`,
  { stdio: "inherit" }
)

manifest.updated_at_utc = new Date().toISOString()
writeFileSync(
  resolve(fixturesRoot, "manifest.json"),
  JSON.stringify(manifest, null, 2) + "\n",
  "utf8"
)

const after = JSON.parse(
  execSync(
    `psql "${process.env.TRADETRAXS_STAGING_DATABASE_URL}" -X -t -A -v ON_ERROR_STOP=1 -c "SELECT json_build_object(
      'trade_count', (SELECT count(*) FROM public.trades WHERE import_fingerprint LIKE '${WP000E_SEED_NAMESPACE}:%'),
      'total_pnl', (SELECT round(coalesce(sum(pnl),0)::numeric,2) FROM public.trades WHERE import_fingerprint LIKE '${WP000E_SEED_NAMESPACE}:%'),
      'wp000f_trades', (SELECT count(*) FROM public.trades WHERE import_fingerprint LIKE 'wp000f:v1:%')
    );"`,
    { encoding: "utf8" }
  ).trim()
)

const anchorsOk =
  before.trade_count === after.trade_count &&
  Number(before.total_pnl) === Number(after.total_pnl)

console.log(
  JSON.stringify(
    {
      ok: anchorsOk,
      wp000e_anchors_before: before,
      wp000e_anchors_after: after,
      manifest_path: resolve(fixturesRoot, "manifest.json"),
    },
    null,
    2
  )
)
process.exit(anchorsOk ? 0 : 1)