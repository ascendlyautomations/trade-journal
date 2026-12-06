#!/usr/bin/env node
/**
 * E2-006 staging — achievements, streaks, onboarding signals (read-only).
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

const primary = cred.accounts.find((a) => a.role === "primary_pro")
const onboardingEmpty = cred.accounts.find((a) => a.role === "onboarding_empty")

const client = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)

async function signIn(acct) {
  await client.auth.signInWithPassword({
    email: acct.email,
    password: acct.password,
  })
}

await signIn(primary)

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

const gettingStarted = await rpcMs("rpc_v1_getting_started_signals")
const streakBundle = await rpcMs("user_streak_milestone_bundle", {
  p_user_id: primary.user_id,
})

const achievements = await client
  .from("achievements")
  .select("id", { count: "exact", head: true })
  .eq("user_id", primary.user_id)

const profileTabAchievements = await rpcMs("rpc_v1_profile_tab_achievements", {
  p_profile_id: primary.user_id,
  p_limit: 12,
})

const onboardingProfile = await (async () => {
  if (!onboardingEmpty) return { skipped: true }
  const c = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
  await c.auth.signInWithPassword({
    email: onboardingEmpty.email,
    password: onboardingEmpty.password,
  })
  const gs = await c.rpc("rpc_v1_getting_started_signals")
  const prof = await c
    .from("profiles")
    .select("onboarding_completed, has_seen_getting_started_intro")
    .eq("id", onboardingEmpty.user_id)
    .maybeSingle()
  return {
    onboarding_completed: prof.data?.onboarding_completed ?? null,
    getting_started_error: gs.error?.message ?? null,
    getting_started_ok: !gs.error,
  }
})()

const unauthorized = await (async () => {
  const guest = cred.accounts.find((a) => a.role === "showcase_guest")
  if (!guest) return { skipped: true }
  const sample = await client
    .from("achievements")
    .select("id, is_public")
    .eq("user_id", primary.user_id)
    .limit(1)
    .maybeSingle()
  const guestClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
  await guestClient.auth.signInWithPassword({
    email: guest.email,
    password: guest.password,
  })
  let guest_mutate_blocked = true
  let guest_mutate_note = "no_primary_achievement_sample"
  if (sample.data?.id) {
    const mutate = await guestClient
      .from("achievements")
      .update({ title: "unauthorized-mutate-probe" })
      .eq("id", sample.data.id)
      .select("id")
    guest_mutate_blocked =
      mutate.error != null || (mutate.data?.length ?? 0) === 0
    guest_mutate_note =
      mutate.error?.message ??
      ((mutate.data?.length ?? 0) === 0 ? "zero_rows_updated" : "updated")
  }
  return {
    guest_mutate_blocked,
    guest_mutate_note,
    sample_is_public: sample.data?.is_public ?? null,
  }
})()

const result = {
  staging_ref: "vasclfbyzwlhngbiwiaq",
  anchors: manifest.expected_financial,
  dashboard_all_net_pnl: allPresetNet,
  getting_started_rpc: {
    ok: gettingStarted.ok,
    ms: gettingStarted.ms,
    error: gettingStarted.error,
  },
  streak_milestone_bundle: {
    ok: streakBundle.ok,
    ms: streakBundle.ms,
    error: streakBundle.error,
  },
  primary_achievements_count: achievements.count ?? null,
  profile_tab_achievements: {
    ok: profileTabAchievements.ok,
    ms: profileTabAchievements.ms,
    error: profileTabAchievements.error,
  },
  onboarding_empty_fixture: onboardingProfile,
  unauthorized_guest_probe: unauthorized,
  ok:
    dashboard.ok &&
    allPresetNet != null &&
    Math.abs(allPresetNet - manifest.expected_financial.total_pnl) < 0.02 &&
    gettingStarted.ok &&
    streakBundle.ok &&
    profileTabAchievements.ok &&
    !achievements.error &&
    unauthorized.guest_mutate_blocked === true ||
      unauthorized.skipped === true,
}

console.log(JSON.stringify(result, null, 2))
process.exit(result.ok ? 0 : 1)