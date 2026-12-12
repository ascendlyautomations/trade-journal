#!/usr/bin/env node
/**
 * Read-only capture of public schema function EXECUTE privileges (staging rollback input).
 *
 * Usage:
 *   TRADETRAXS_STAGING_DATABASE_URL=postgresql://... \
 *     node supabase/staging/scripts/entitlement-phase1-capture-function-grants.mjs \
 *     > supabase/staging/artifacts/entitlement-phase1-pre-migration-grants.json
 */
import pg from "pg"

const databaseUrl = process.env.TRADETRAXS_STAGING_DATABASE_URL
if (!databaseUrl) {
  console.error("TRADETRAXS_STAGING_DATABASE_URL is required")
  process.exit(1)
}

const client = new pg.Client({ connectionString: databaseUrl })
await client.connect()

const { rows } = await client.query(`
  select
    p.oid::regprocedure::text as signature,
    p.proname as name,
    p.prosecdef as security_definer,
    has_function_privilege('authenticated', p.oid, 'EXECUTE') as auth_exec,
    has_function_privilege('anon', p.oid, 'EXECUTE') as anon_exec,
    has_function_privilege('service_role', p.oid, 'EXECUTE') as service_exec
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.prokind = 'f'
  order by 1
`)

await client.end()

const payload = {
  captured_at: new Date().toISOString(),
  project_hint: "vasclfbyzwlhngbiwiaq",
  summary: {
    total: rows.length,
    auth_exec: rows.filter((r) => r.auth_exec).length,
    anon_exec: rows.filter((r) => r.anon_exec).length,
  },
  functions: rows,
}

process.stdout.write(JSON.stringify(payload, null, 2) + "\n")