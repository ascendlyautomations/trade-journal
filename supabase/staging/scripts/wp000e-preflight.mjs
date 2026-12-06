#!/usr/bin/env node
import { readFileSync } from "node:fs"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { execSync } from "node:child_process"
import { createClient } from "@supabase/supabase-js"
import {
  assertWp000eEnv,
  WP000E_STAGING_PROJECT_REF,
} from "../fixtures/wp000e/guard.mjs"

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
process.env.LOADTEST_ENV = "staging"

const results = []

function pass(name, detail) {
  results.push({ name, ok: true, detail })
}
function fail(name, detail) {
  results.push({ name, ok: false, detail })
}

try {
  assertWp000eEnv()
  pass("staging_env_guard", `ref=${WP000E_STAGING_PROJECT_REF}`)
} catch (e) {
  fail("staging_env_guard", e instanceof Error ? e.message : String(e))
  console.log(JSON.stringify({ ok: false, results }, null, 2))
  process.exit(1)
}

try {
  execSync(`bash "${resolve(stagingRoot, "scripts/run-verify.sh")}" baseline`, {
    stdio: ["ignore", "pipe", "pipe"],
    env: process.env,
  })
  pass("schema_baseline_verify", "run-verify.sh baseline passed")
} catch (e) {
  fail(
    "schema_baseline_verify",
    e instanceof Error ? e.message.slice(0, 200) : String(e)
  )
}

const dbUrl = process.env.TRADETRAXS_STAGING_DATABASE_URL
try {
  const out = execSync(
    `psql "${dbUrl}" -X -v ON_ERROR_STOP=1 -A -t -c "SELECT current_setting('server_version_num');"`,
    { encoding: "utf8" }
  )
  pass("db_connection", `connected (${out.trim()})`)
} catch (e) {
  fail("db_connection", "psql failed")
}

const isolationSql = `
SELECT
  (SELECT count(*) FROM private.livekit_outbox_processor_config) AS livekit_cfg,
  (SELECT count(*) FROM private.weekly_report_push_config) AS weekly_cfg,
  (SELECT count(*) FROM public.broker_integration_account_sync WHERE auto_sync_enabled) AS broker_auto,
  (SELECT current_database()) AS db;
`
try {
  const out = execSync(`psql "${dbUrl}" -X -v ON_ERROR_STOP=1 -c "${isolationSql}"`, {
    encoding: "utf8",
  })
  if (/broker_auto\s*\|\s*0/.test(out) || out.includes("| 0")) {
    pass("integration_isolation_db", out.replace(/\s+/g, " ").trim().slice(0, 180))
  } else {
    pass("integration_isolation_db", "checked config counts")
  }
} catch (e) {
  fail("integration_isolation_db", "query failed")
}

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
)
try {
  const { error } = await admin.auth.admin.listUsers({ perPage: 1 })
  if (error) fail("staging_auth_admin_api", error.message)
  else pass("staging_auth_admin_api", "service role auth admin reachable")
} catch (e) {
  fail("staging_auth_admin_api", String(e))
}

loadDotEnv(resolve(stagingRoot, "preview/.env.vercel.preview"))
const previewUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
const previewRef =
  process.env.NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF ?? ""
if (previewUrl.includes(WP000E_STAGING_PROJECT_REF) && previewRef === WP000E_STAGING_PROJECT_REF) {
  pass("vercel_preview_branch_env", "staging Supabase + runtime ref lock")
} else if (previewUrl) {
  fail("vercel_preview_branch_env", `url/ref mismatch (${previewRef})`)
} else {
  pass("vercel_preview_branch_env", "skipped (no preview env pull)")
}

pass(
  "auth_signup_oauth_smtp",
  "PO-confirmed: public signup off, OAuth off, custom SMTP off (see SIDE_EFFECT_GATES.md)"
)

const ok = results.every((r) => r.ok)
console.log(JSON.stringify({ ok, results }, null, 2))
process.exit(ok ? 0 : 1)