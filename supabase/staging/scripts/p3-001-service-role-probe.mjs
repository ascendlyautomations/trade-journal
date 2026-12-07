#!/usr/bin/env node
/**
 * P3-001 — reproduce service_role table privilege gaps (staging only).
 * No credentials logged.
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { createClient } from "@supabase/supabase-js"
import { loadStagingDotEnv, stagingRootPath } from "./lib/load-staging-env.mjs"

loadStagingDotEnv()

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url?.includes("vasclfbyzwlhngbiwiaq") || !serviceKey) {
  console.error("staging service role env missing")
  process.exit(2)
}

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const probes = [
  { name: "posts", run: () => admin.from("posts").select("id").limit(1) },
  { name: "profiles", run: () => admin.from("profiles").select("id").limit(1) },
  {
    name: "early_access_campaigns",
    run: () => admin.from("early_access_campaigns").select("campaign_key").limit(1),
  },
  {
    name: "room_live_broadcasts",
    run: () => admin.from("room_live_broadcasts").select("id").limit(1),
  },
  {
    name: "app_monetization_settings",
    run: () => admin.from("app_monetization_settings").select("id").limit(1),
  },
  {
    name: "broker_integration_connections",
    run: () => admin.from("broker_integration_connections").select("id").limit(1),
  },
]

const results = {}
for (const p of probes) {
  const { error } = await p.run()
  results[p.name] = {
    ok: !error,
    code: error?.code ?? null,
    message: error?.message?.slice(0, 120) ?? null,
  }
}

let dbPrivileges = null
const dbUrl = process.env.TRADETRAXS_STAGING_DATABASE_URL
if (dbUrl) {
  const { execSync } = await import("node:child_process")
  const sql =
    "SELECT json_build_object(" +
    "'service_role_public_grant_count'," +
    "(SELECT count(*)::int FROM information_schema.role_table_grants WHERE grantee = 'service_role' AND table_schema = 'public')," +
    "'has_select', json_build_object(" +
    "'posts', has_table_privilege('service_role', 'public.posts', 'SELECT')," +
    "'profiles', has_table_privilege('service_role', 'public.profiles', 'SELECT')," +
    "'early_access_campaigns', has_table_privilege('service_role', 'public.early_access_campaigns', 'SELECT')," +
    "'room_live_broadcasts', has_table_privilege('service_role', 'public.room_live_broadcasts', 'SELECT')" +
    "));"
  try {
    dbPrivileges = JSON.parse(
      execSync(
        `psql "$TRADETRAXS_STAGING_DATABASE_URL" -X -t -A -c ${JSON.stringify(sql)}`,
        {
          encoding: "utf8",
          env: { ...process.env, TRADETRAXS_STAGING_DATABASE_URL: dbUrl },
        }
      ).trim()
    )
  } catch {
    dbPrivileges = { error: "psql_privilege_query_failed" }
  }
}

const stripePresent = Boolean(process.env.STRIPE_SECRET_KEY?.startsWith("sk_"))
const stripeStagingSafe =
  process.env.TRADETRAXS_STAGING_EXTERNAL_INTEGRATIONS === "disabled"
    ? !process.env.STRIPE_SECRET_KEY ||
      process.env.STRIPE_SECRET_KEY === "TRADETRAXS_STAGING_NEUTRALIZED"
    : null

console.log(
  JSON.stringify(
    {
      package: "P3-001-service-role-probe",
      staging_ref: "vasclfbyzwlhngbiwiaq",
      rest_probes: results,
      db_privileges: dbPrivileges,
      env_note: {
        stripe_key_loaded_in_shell: stripePresent,
        external_integrations_disabled_flag:
          process.env.TRADETRAXS_STAGING_EXTERNAL_INTEGRATIONS ?? null,
        stripe_neutral_when_disabled: stripeStagingSafe,
      },
      ok: Object.values(results).every((r) => r.ok),
    },
    null,
    2
  )
)
process.exit(Object.values(results).every((r) => r.ok) ? 0 : 1)