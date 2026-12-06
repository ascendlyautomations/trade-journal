#!/usr/bin/env node
/**
 * I2-004 preflight — isolation, WP-000E anchors, I2-003 dependency probe (read-only).
 */
import { readFileSync } from "node:fs"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { execSync } from "node:child_process"
import { assertWp000eEnv } from "../fixtures/wp000e/guard.mjs"
import { buildWp000fExpansionSql } from "../fixtures/wp000f/build-sql.mjs"

const stagingRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..")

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

loadDotEnv(resolve(stagingRoot, ".env.local"))
process.env.TRADETRAXS_ENV = "staging"

const results = []
const push = (name, ok, detail) => results.push({ name, ok, detail })

try {
  assertWp000eEnv()
  push("staging_isolation", true, "guard passed")
} catch (e) {
  push("staging_isolation", false, String(e))
}

let anchors = null
try {
  const dbUrl = process.env.TRADETRAXS_STAGING_DATABASE_URL
  anchors = JSON.parse(
    execSync(
      `psql "${dbUrl}" -X -t -A -v ON_ERROR_STOP=1 -c "SELECT json_build_object(
        'trade_count', (SELECT count(*) FROM public.trades WHERE import_fingerprint LIKE 'wp000e:v1:%'),
        'total_pnl', (SELECT round(coalesce(sum(pnl),0)::numeric,2) FROM public.trades WHERE import_fingerprint LIKE 'wp000e:v1:%')
      );"`,
      { encoding: "utf8" }
    ).trim()
  )
  const mf = readFileSync(
    resolve(stagingRoot, "fixtures/wp000e/manifest.json"),
    "utf8"
  )
  const expected = JSON.parse(mf).expected_financial
  push(
    "wp000e_financial_anchors",
    anchors.trade_count === expected.trade_count &&
      Number(anchors.total_pnl) === expected.total_pnl,
    { live: anchors, expected }
  )
} catch (e) {
  push("wp000e_financial_anchors", false, "psql or manifest failed")
}

try {
  let out = ""
  try {
    out = execSync(`node "${resolve(stagingRoot, "scripts/i2-003-verify.mjs")}"`, {
      encoding: "utf8",
    })
  } catch (e) {
    out = String(e.stdout ?? "")
  }
  const i2 = JSON.parse(out)
  push("i2_003_corrections_applied", i2.ok === true, {
    grants: i2.grants,
    publication: i2.publication,
    note: i2.ok
      ? "ready for expanded RTV"
      : "apply I2-003 SQL before full feature RTV; fixtures may still seed",
  })
} catch (e) {
  push("i2_003_corrections_applied", false, "i2-003-verify output parse failed")
}

const { manifest: expansionManifest, sql } = buildWp000fExpansionSql()
const rowEst = expansionManifest.fixtures?.rooms?.row_estimates ?? {}
const executionSummary = {
  users_to_create: 0,
  users_reused: expansionManifest.users_reused,
  tables_touched: [
    "accounts",
    "trades",
    "rooms",
    "room_sections",
    "room_members",
    "room_messages",
    "room_join_requests",
    "room_bans",
    "conversations",
    "conversation_participants",
    "direct_messages",
    "conversation_member_preferences",
    "user_blocks",
    "profile_posts",
    "reels",
    "notifications",
    "account_payout_cycles",
    "prop_firm_expenses",
    "ai_coach_* (conditional)",
  ],
  estimated_rows: {
    secondary_trades: expansionManifest.fixtures?.journal_secondary?.expected_trade_count,
    room_messages: rowEst.messages,
    dm_messages: expansionManifest.fixtures?.messaging?.dm_message_count,
  },
  storage_objects: 0,
  wp000e_records_modified: "profiles unchanged; primary journal untouched",
  side_effects: "INSERTs run with session_replication_role=replica to suppress triggers",
  cleanup_scope: "wp000f:v1 fingerprints + deterministic fixture UUIDs in wp000f/manifest.json",
  sql_bytes: Buffer.byteLength(sql, "utf8"),
  approval_env: "WP000F_EXPAND_CONFIRM=yes",
}

const report = {
  ok: results
    .filter((r) => r.name !== "i2_003_corrections_applied")
    .every((r) => r.ok),
  results,
  execution_summary: executionSummary,
  expansion_manifest_preview: {
    namespace: expansionManifest.namespace,
    authorization: expansionManifest.fixtures?.rooms?.authorization,
  },
  fixture_application: "BLOCKED until WP000F_EXPAND_CONFIRM=yes",
}

console.log(JSON.stringify(report, null, 2))
process.exit(report.ok ? 0 : 1)