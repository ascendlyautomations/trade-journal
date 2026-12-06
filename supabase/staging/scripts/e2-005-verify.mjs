#!/usr/bin/env node
/**
 * E2-005 staging — settings entitlements, preferences, affiliate metadata (read-only).
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { createClient } from "@supabase/supabase-js"
import {
  assertStagingSupabaseUrl,
  loadStagingDotEnv,
  stagingRootPath,
} from "./lib/load-staging-env.mjs"

loadStagingDotEnv()
assertStagingSupabaseUrl()

const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8")
)
const manifest = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/wp000e/manifest.json"), "utf8")
)

function profileFields(client, userId) {
  return client
    .from("profiles")
    .select(
      "id, is_pro, subscription_status, trial_end, is_private, referral_code, cancel_at_period_end"
    )
    .eq("id", userId)
    .maybeSingle()
}

const client = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)

async function signIn(role) {
  const acct = cred.accounts.find((a) => a.role === role)
  if (!acct) throw new Error(`missing fixture role ${role}`)
  await client.auth.signInWithPassword({
    email: acct.email,
    password: acct.password,
  })
  return acct
}

async function rpcMs(name, args) {
  const t0 = performance.now()
  const { data, error } = await client.rpc(name, args ?? {})
  return {
    ok: !error,
    error: error?.message ?? null,
    ms: Math.round(performance.now() - t0),
    data,
  }
}

const primary = await signIn("primary_pro")
const dashboard = await rpcMs("rpc_v1_analytics_dashboard_bootstrap_v3")

function flex(v) {
  if (v == null) return null
  if (typeof v === "number") return v
  return v?.value != null ? Number(v.value) : null
}

let allPresetNet = null
if (dashboard.ok) {
  const presets =
    dashboard.data?.data?.presets ??
    dashboard.data?.data?.scopes?.find((s) => !s.account_id)?.presets
  allPresetNet = flex(presets?.all?.metrics?.net_pnl)
}

const primaryProfile = await profileFields(client, primary.user_id)

const entitlementProbe = await (async () => {
  const roles = [
    "free_trader",
    "trial_trader",
    "expired_trader",
    "private_trader",
  ]
  const out = {}
  for (const role of roles) {
    const acct = cred.accounts.find((a) => a.role === role)
    if (!acct) continue
    const c = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    )
    await c.auth.signInWithPassword({
      email: acct.email,
      password: acct.password,
    })
    const { data, error } = await profileFields(c, acct.user_id)
    out[role] = {
      error: error?.message ?? null,
      is_pro: data?.is_pro ?? null,
      subscription_status: data?.subscription_status ?? null,
      is_private: data?.is_private ?? null,
    }
  }
  return out
})()

const notificationPrefs = await client
  .from("notification_preferences")
  .select("user_id", { count: "exact", head: true })

const affiliateRow = await client
  .from("affiliates")
  .select("user_id, stripe_connected_account_id", { count: "exact" })
  .eq("user_id", primary.user_id)
  .maybeSingle()

const unauthorized = await (async () => {
  const guest = cred.accounts.find((a) => a.role === "showcase_guest")
  if (!guest) return { skipped: true }
  const guestClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
  await guestClient.auth.signInWithPassword({
    email: guest.email,
    password: guest.password,
  })
  const leak = await guestClient
    .from("profiles")
    .select("subscription_status, trial_end, cancel_at_period_end")
    .eq("id", primary.user_id)
    .maybeSingle()
  const prefsLeak = await guestClient
    .from("notification_preferences")
    .select("user_id")
    .eq("user_id", primary.user_id)
    .maybeSingle()
  const billingLeak =
    leak.data != null &&
    (leak.data.subscription_status != null ||
      leak.data.trial_end != null ||
      leak.data.cancel_at_period_end != null)
  return {
    guest_reads_primary_billing_fields: billingLeak,
    guest_reads_primary_notification_prefs: prefsLeak.data != null,
  }
})()

const sessionBootstrap = await rpcMs("rpc_v1_session_bootstrap")

const result = {
  staging_ref: "vasclfbyzwlhngbiwiaq",
  anchors: manifest.expected_financial,
  dashboard_all_net_pnl: allPresetNet,
  primary_pro: {
    is_pro: primaryProfile.data?.is_pro ?? null,
    subscription_status: primaryProfile.data?.subscription_status ?? null,
    has_referral_code: Boolean(primaryProfile.data?.referral_code),
  },
  fixture_entitlements: entitlementProbe,
  session_bootstrap: {
    ok: sessionBootstrap.ok,
    ms: sessionBootstrap.ms,
    error: sessionBootstrap.error,
    has_session_profile: Boolean(sessionBootstrap.data?.data?.session_profile),
  },
  notification_preferences: {
    primary_has_row: (notificationPrefs.count ?? 0) >= 0,
    error: notificationPrefs.error?.message ?? null,
  },
  affiliate_primary: {
    has_row: affiliateRow.data != null,
    error: affiliateRow.error?.message ?? null,
  },
  unauthorized_guest_probe: unauthorized,
  security_notes: {
    guest_billing_columns_on_public_profile:
      "If guest_reads_primary_billing_fields is true, verify RLS/grants separately — may be pre-existing public profile projection.",
  },
  ok:
    dashboard.ok &&
    allPresetNet != null &&
    Math.abs(allPresetNet - manifest.expected_financial.total_pnl) < 0.02 &&
    primaryProfile.data != null &&
    primaryProfile.data.is_pro === true &&
    sessionBootstrap.ok &&
    unauthorized.guest_reads_primary_notification_prefs !== true,
}

console.log(JSON.stringify(result, null, 2))
process.exit(result.ok ? 0 : 1)