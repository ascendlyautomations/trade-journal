#!/usr/bin/env node
/**
 * P2-001 closure: isolation, function grants spot-check, session RPC, optional next build.
 */
import { readFileSync, existsSync } from "node:fs"
import { resolve } from "node:path"
import { execSync } from "node:child_process"
import { createClient } from "@supabase/supabase-js"
import {
  assertStagingSupabaseUrl,
  loadStagingDotEnv,
  stagingRootPath,
} from "./lib/load-staging-env.mjs"
const TRADETRAXS_PRODUCTION_SUPABASE_PROJECT_REF = "fobudrkniacatvilbofw"

loadStagingDotEnv()
const stagingRef = assertStagingSupabaseUrl()

const rootEnv = resolve(process.cwd(), ".env.local")
let rootEnvCheck = { exists: false, staging_locked: false, production_blocked: false, production_url: false }
if (existsSync(rootEnv)) {
  const text = readFileSync(rootEnv, "utf8")
  rootEnvCheck.exists = true
  rootEnvCheck.staging_locked =
    /NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF=vasclfbyzwlhngbiwiaq/.test(
      text
    )
  rootEnvCheck.production_blocked =
    /TRADETRAXS_BLOCK_PRODUCTION_SUPABASE=1/.test(text)
  rootEnvCheck.production_url = text.includes(TRADETRAXS_PRODUCTION_SUPABASE_PROJECT_REF)
}

const dbUrl = process.env.TRADETRAXS_STAGING_DATABASE_URL
const adminExec = JSON.parse(
  execSync(
    `psql "${dbUrl}" -X -t -A -c "SELECT coalesce(json_agg(proname), '[]'::json) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace JOIN LATERAL aclexplode(p.proacl) a ON true JOIN pg_roles r ON r.oid=a.grantee WHERE n.nspname='public' AND r.rolname='authenticated' AND a.privilege_type='EXECUTE' AND p.proname LIKE 'rpc_v1_admin%';"`,
    { encoding: "utf8" }
  ).trim()
)

const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8")
)
const primary = cred.accounts.find((a) => a.role === "primary_pro")
const client = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)
const signIn = await client.auth.signInWithPassword({
  email: primary.email,
  password: primary.password,
})
let sessionOk = false
let sessionBytes = 0
if (!signIn.error && signIn.data.session) {
  await client.auth.setSession({
    access_token: signIn.data.session.access_token,
    refresh_token: signIn.data.session.refresh_token,
  })
  const { data, error } = await client.rpc("rpc_v1_session_bootstrap")
  sessionOk = !error && Boolean(data)
  sessionBytes = data ? JSON.stringify(data).length : 0
}

const report = {
  staging_ref: stagingRef,
  root_env: rootEnvCheck,
  authenticated_admin_rpc_execute: adminExec,
  session_rpc: { ok: sessionOk, bytes: sessionBytes },
  table_privilege_debt:
    "141 public tables still grant authenticated DML via 007 explicit loop; RLS enforced; trades/profiles column-scoped.",
  function_privilege_note:
    "EXECUTE ON ALL FUNCTIONS remains for remaining RPCs; 008 revokes admin/demo/ai ingest from authenticated.",
  ok:
    stagingRef === "vasclfbyzwlhngbiwiaq" &&
    !rootEnvCheck.production_url &&
    adminExec.length === 0 &&
    sessionOk,
}

console.log(JSON.stringify(report, null, 2))
process.exit(report.ok ? 0 : 1)