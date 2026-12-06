#!/usr/bin/env node
import { readFileSync, writeFileSync, chmodSync, mkdirSync } from "node:fs"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { execSync } from "node:child_process"
import { randomBytes } from "node:crypto"
import { createClient } from "@supabase/supabase-js"
import { WP000E_PERSONAS, WP000E_SEED_NAMESPACE } from "../fixtures/wp000e/identities.mjs"
import { assertWp000eEnv } from "../fixtures/wp000e/guard.mjs"
import { deterministicUuid } from "../fixtures/wp000e/deterministic.mjs"
import { buildPrimaryJournalSql } from "../fixtures/wp000e/generate-primary-journal-sql.mjs"
import { buildSocialSql } from "../fixtures/wp000e/generate-social-sql.mjs"

const stagingRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const fixturesRoot = resolve(stagingRoot, "fixtures/wp000e")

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

execSync(`bash "${resolve(stagingRoot, "scripts/apply-wp000e-api-grants.sh")}"`, {
  stdio: "inherit",
  env: process.env,
})

if (process.env.WP000E_SEED_CONFIRM !== "yes") {
  console.error("Set WP000E_SEED_CONFIRM=yes to apply staging fixtures.")
  process.exit(1)
}

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
)

function genPassword() {
  return randomBytes(18).toString("base64url")
}

const idsByRole = {}
const credentials = {
  generated_at_utc: new Date().toISOString(),
  namespace: WP000E_SEED_NAMESPACE,
  project_ref: "vasclfbyzwlhngbiwiaq",
  accounts: [],
}

for (const persona of WP000E_PERSONAS) {
  const userId = deterministicUuid(`user:${persona.role}`)
  idsByRole[persona.role] = userId
  const password = genPassword()

  const { data: listed } = await admin.auth.admin.listUsers({ perPage: 200 })
  const existing = listed?.users?.find(
    (u) => u.id === userId || u.email?.toLowerCase() === persona.email
  )

  if (!existing) {
    const { error } = await admin.auth.admin.createUser({
      id: userId,
      email: persona.email,
      password,
      email_confirm: true,
      user_metadata: {
        wp000e_fixture: persona.role,
        full_name: persona.label,
        username: persona.username,
      },
    })
    if (error) throw new Error(`createUser ${persona.role}: ${error.message}`)
  } else {
    const { error } = await admin.auth.admin.updateUserById(existing.id, {
      password,
      email_confirm: true,
    })
    if (error) throw new Error(`updateUser ${persona.role}: ${error.message}`)
    idsByRole[persona.role] = existing.id
  }

  credentials.accounts.push({
    role: persona.role,
    email: persona.email,
    user_id: idsByRole[persona.role],
    password,
    purpose: persona.label,
  })
}

function sqlStr(s) {
  if (s == null) return "null"
  return `'${String(s).replace(/'/g, "''")}'`
}

function patchProfileSql(userId, patch) {
  const sets = Object.entries(patch).map(([k, v]) => {
    if (typeof v === "boolean") return `${k} = ${v}`
    if (v === null) return `${k} = null`
    if (typeof v === "number") return `${k} = ${v}`
    return `${k} = ${sqlStr(v)}`
  })
  return `UPDATE public.profiles SET ${sets.join(", ")} WHERE id = ${sqlStr(userId)}::uuid;`
}

const now = new Date()
const trialEnd = new Date(now.getTime() + 7 * 864e5).toISOString()
const expiredTrial = new Date(now.getTime() - 14 * 864e5).toISOString()

const profilePatches = []
profilePatches.push(patchProfileSql(idsByRole.primary_pro, {
  username: "wp000e_primary_pro",
  name: "WP-000E Primary Pro",
  is_pro: true,
  subscription_status: "active",
  is_private: false,
  onboarding_completed: true,
  signup_flow_source: "standard_email",
}))

profilePatches.push(patchProfileSql(idsByRole.secondary_pro, {
  username: "wp000e_secondary_pro",
  name: "WP-000E Secondary Pro",
  is_pro: true,
  subscription_status: "active",
  is_private: false,
  onboarding_completed: true,
  signup_flow_source: "standard_email",
}))

profilePatches.push(patchProfileSql(idsByRole.free_trader, {
  username: "wp000e_free",
  name: "WP-000E Free",
  is_pro: false,
  subscription_status: null,
  is_private: false,
  onboarding_completed: true,
  signup_flow_source: "standard_email",
}))

profilePatches.push(patchProfileSql(idsByRole.trial_trader, {
  username: "wp000e_trial",
  name: "WP-000E Trial",
  is_pro: false,
  subscription_status: "trialing",
  trial_end: trialEnd,
  is_private: false,
  onboarding_completed: true,
  signup_flow_source: "standard_email",
}))

profilePatches.push(patchProfileSql(idsByRole.expired_trader, {
  username: "wp000e_expired",
  name: "WP-000E Expired",
  is_pro: false,
  subscription_status: "canceled",
  trial_end: expiredTrial,
  is_private: false,
  onboarding_completed: true,
  signup_flow_source: "standard_email",
}))

profilePatches.push(patchProfileSql(idsByRole.private_trader, {
  username: "wp000e_private",
  name: "WP-000E Private",
  is_pro: true,
  subscription_status: "active",
  is_private: true,
  onboarding_completed: true,
  signup_flow_source: "standard_email",
}))

profilePatches.push(patchProfileSql(idsByRole.onboarding_empty, {
  username: "wp000e_new",
  name: "WP-000E New",
  is_pro: false,
  is_private: true,
  onboarding_completed: false,
  signup_flow_source: "standard_email",
}))

profilePatches.push(patchProfileSql(idsByRole.showcase_guest, {
  username: "wp000e_showcase",
  name: "WP-000E Showcase",
  is_pro: true,
  subscription_status: "active",
  is_private: false,
  onboarding_completed: true,
  bio: `[${WP000E_SEED_NAMESPACE}] staging showcase`,
  signup_flow_source: "standard_email",
}))

const { sql: primarySql, expected } = buildPrimaryJournalSql(idsByRole.primary_pro)
const socialSql = buildSocialSql(idsByRole)
const dbUrl = process.env.TRADETRAXS_STAGING_DATABASE_URL
const sqlPath = resolve(fixturesRoot, ".last-apply.sql")
writeFileSync(sqlPath, `${profilePatches.join("\n")}\n${primarySql}\n${socialSql}`, "utf8")

execSync(`psql "${dbUrl}" -X -v ON_ERROR_STOP=1 -f "${sqlPath}"`, {
  stdio: "inherit",
})

const counts = JSON.parse(
  execSync(
    `psql "${dbUrl}" -X -t -A -v ON_ERROR_STOP=1 -c "SELECT json_build_object(
      'auth_users', (SELECT count(*) FROM auth.users WHERE email LIKE 'wp000e-%@example.com'),
      'trades', (SELECT count(*) FROM public.trades WHERE import_fingerprint LIKE '${WP000E_SEED_NAMESPACE}:%'),
      'accounts', (SELECT count(*) FROM public.accounts WHERE note LIKE '%[${WP000E_SEED_NAMESPACE}]%'),
      'followers', (SELECT count(*) FROM public.followers),
      'conversations', (SELECT count(*) FROM public.conversations WHERE last_message LIKE '%[${WP000E_SEED_NAMESPACE}]%'),
      'prop_firm_expenses', (SELECT count(*) FROM public.prop_firm_expenses WHERE notes LIKE '%[${WP000E_SEED_NAMESPACE}]%')
    );"`,
    { encoding: "utf8" }
  ).trim()
)

const credPath = resolve(stagingRoot, "fixtures/.credentials.local.json")
mkdirSync(dirname(credPath), { recursive: true })
writeFileSync(credPath, JSON.stringify(credentials, null, 2) + "\n", {
  mode: 0o600,
})
chmodSync(credPath, 0o600)

const manifest = {
  namespace: WP000E_SEED_NAMESPACE,
  project_ref: "vasclfbyzwlhngbiwiaq",
  updated_at_utc: new Date().toISOString(),
  owners: {
    primary_data: idsByRole.primary_pro,
    showcase_guest: idsByRole.showcase_guest,
  },
  expected_financial: expected,
  counts,
  unsupported_fixture_surfaces: [
    "LiveKit voice/broadcast sessions",
    "Broker OAuth connected accounts",
    "Stripe/Apple live billing webhooks",
    "Trading rules table (no dedicated public.trading_rules in schema)",
    "Backtesting persisted runs (seed AI analyst conversation only)",
  ],
}

writeFileSync(
  resolve(fixturesRoot, "manifest.json"),
  JSON.stringify(manifest, null, 2) + "\n",
  "utf8"
)

console.log(JSON.stringify({ ok: true, manifest, credentials_file: credPath }, null, 2))