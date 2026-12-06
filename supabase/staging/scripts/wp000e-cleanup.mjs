#!/usr/bin/env node
import { readFileSync } from "node:fs"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { execSync } from "node:child_process"
import { createClient } from "@supabase/supabase-js"
import { WP000E_SEED_NAMESPACE } from "../fixtures/wp000e/identities.mjs"
import { assertWp000eEnv } from "../fixtures/wp000e/guard.mjs"

const stagingRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..")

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
    process.env[key] = val
  }
}

loadDotEnv(resolve(stagingRoot, ".env.local"))
process.env.TRADETRAXS_ENV = "staging"
assertWp000eEnv()

if (process.env.WP000E_CLEANUP_CONFIRM !== "yes") {
  console.error("Set WP000E_CLEANUP_CONFIRM=yes to delete WP-000E fixture rows only.")
  process.exit(1)
}

const NS = WP000E_SEED_NAMESPACE
const dbUrl = process.env.TRADETRAXS_STAGING_DATABASE_URL
const sql = `
BEGIN;
DELETE FROM public.notifications WHERE message LIKE '%[${NS}]%';
DELETE FROM public.direct_messages WHERE content LIKE '%[${NS}]%';
DELETE FROM public.conversation_participants WHERE conversation_id IN (
  SELECT id FROM public.conversations WHERE last_message LIKE '%[${NS}]%'
);
DELETE FROM public.conversations WHERE last_message LIKE '%[${NS}]%';
DELETE FROM public.posts WHERE caption LIKE '%[${NS}]%';
DELETE FROM public.profile_posts WHERE content LIKE '%[${NS}]%';
DELETE FROM public.vault_items WHERE user_id IN (SELECT id FROM auth.users WHERE email LIKE 'wp000e-%@example.com');
DELETE FROM public.ai_coach_conversations WHERE title LIKE 'WP-000E%';
DELETE FROM public.achievements WHERE metadata->>'seed' = '${NS}';
DELETE FROM public.account_payout_entries WHERE note LIKE '%[${NS}%';
DELETE FROM public.account_payout_cycles WHERE note LIKE '%[${NS}%';
DELETE FROM public.prop_firm_expenses WHERE notes LIKE '%[${NS}]%';
DELETE FROM public.trades WHERE import_fingerprint LIKE '${NS}:%';
DELETE FROM public.copy_trading_group_accounts WHERE group_id IN (
  SELECT id FROM public.copy_trading_groups WHERE name = 'WP-000E Copy Group'
);
DELETE FROM public.copy_trading_groups WHERE name = 'WP-000E Copy Group';
DELETE FROM public.accounts WHERE note LIKE '%[${NS}]%';
COMMIT;
`
execSync(`psql "${dbUrl}" -X -v ON_ERROR_STOP=1 -c "${sql.replace(/"/g, '\\"')}"`, {
  stdio: "inherit",
})

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
)

const { data } = await admin.auth.admin.listUsers({ perPage: 200 })
for (const u of data?.users ?? []) {
  if (u.email?.startsWith("wp000e-") && u.email?.endsWith("@example.com")) {
    await admin.auth.admin.deleteUser(u.id)
  }
}

console.log(JSON.stringify({ ok: true, namespace: NS }, null, 2))