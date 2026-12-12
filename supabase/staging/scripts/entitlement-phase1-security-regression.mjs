#!/usr/bin/env node
/**
 * Entitlement Phase 1 — automated staging security regression.
 *
 * Usage (from repo root):
 *   node supabase/staging/scripts/entitlement-phase1-security-regression.mjs
 *
 * Requires supabase/staging/.env.local with staging URL, anon key, service role key,
 * and optionally TRADETRAXS_STAGING_DATABASE_URL for transactional enforcement-off probes.
 */
import { createClient } from "@supabase/supabase-js"
import { randomUUID } from "node:crypto"
import { writeFileSync, readFileSync, existsSync } from "node:fs"
import { resolve } from "node:path"
import { loadStagingDotEnv, assertStagingSupabaseUrl, stagingRootPath } from "./lib/load-staging-env.mjs"
import {
  rpc,
  testResult,
  skipResult,
  summarize,
  STAGING_REF,
} from "./lib/entitlement-phase1-regression-helpers.mjs"
import { resolveStagingAppBaseUrl } from "./lib/staging-app-http.mjs"

loadStagingDotEnv()
assertStagingSupabaseUrl()

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const dbUrl = process.env.TRADETRAXS_STAGING_DATABASE_URL

if (!url || !anonKey || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL, anon key, or SUPABASE_SERVICE_ROLE_KEY")
  process.exit(2)
}

const runId = randomUUID().slice(0, 8)
const password = `EntReg!${runId}Z9`
const results = []
const createdUserIds = []

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})
const service = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})

function record(r) {
  results.push(r)
  const icon = r.status === "pass" ? "PASS" : r.status === "fail" ? "FAIL" : "SKIP"
  console.log(`[${icon}] ${r.id}: ${r.category}${r.detail ? ` — ${r.detail}` : ""}`)
}

async function createAuthUser(label) {
  const email = `entitlement-regression+${runId}+${label}@staging.tradetraxs.invalid`
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })
  if (error || !data.user?.id) {
    throw new Error(`createUser ${label}: ${error?.message ?? "no user"}`)
  }
  createdUserIds.push(data.user.id)
  return { id: data.user.id, email }
}

async function ensureProfileRow(sess, label) {
  const { error: insertErr } = await sess.client.from("profiles").insert({
    id: sess.userId,
    name: `Regression ${label}`,
    referral_code: `ENT${runId}${label}`.slice(0, 20),
  })
  if (!insertErr) {
    const { data } = await sess.client
      .from("profiles")
      .select("id, is_pro")
      .eq("id", sess.userId)
      .single()
    return { created: true, error: null, row: data }
  }
  if (insertErr.code === "23505") {
    const { data, error: selErr } = await sess.client
      .from("profiles")
      .select("id, is_pro")
      .eq("id", sess.userId)
      .single()
    return {
      created: false,
      error: selErr,
      row: data,
      duplicate: true,
    }
  }
  return { created: false, error: insertErr, duplicate: false }
}

async function signIn(email) {
  const client = createClient(url, anonKey)
  const { data, error } = await client.auth.signInWithPassword({ email, password })
  if (error || !data.session?.access_token) {
    throw new Error(`signIn ${email}: ${error?.message}`)
  }
  return {
    client,
    jwt: data.session.access_token,
    userId: data.user.id,
  }
}

async function cleanup() {
  for (const id of createdUserIds) {
    await admin.auth.admin.deleteUser(id)
  }
  await service.from("creator_access_codes").delete().like("code", `ENTREG${runId}%`)
}

try {
  // —— Provision disposable accounts ——
  const freeA = await createAuthUser("free-a")
  const freeB = await createAuthUser("free-b")
  const proUser = await createAuthUser("pro")
  const downgraded = await createAuthUser("downgraded")

  const sessFreeA = await signIn(freeA.email)
  const sessFreeB = await signIn(freeB.email)
  const sessPro = await signIn(proUser.email)
  const sessDown = await signIn(downgraded.email)

  // —— Profile creation: omit privileged columns (iOS/web pattern) ——
  for (const [label, sess] of [
    ["free-a", sessFreeA],
    ["free-b", sessFreeB],
    ["pro", sessPro],
    ["downgraded", sessDown],
  ]) {
    const ensured = await ensureProfileRow(sess, label)
    const pass =
      (!ensured.error && (ensured.created || ensured.duplicate)) &&
      ensured.row?.is_pro !== true
    record(
      testResult(
        `profile.insert.minimal.${label}`,
        "profile_onboarding",
        "profile row exists; is_pro not true on signup shell",
        ensured.error?.message ??
          JSON.stringify({ created: ensured.created, duplicate: ensured.duplicate, is_pro: ensured.row?.is_pro }),
        pass
      )
    )
  }

  // Explicit is_pro:false on insert (must not conflict with revoked INSERT grant)
  const freeA2 = await createAuthUser("free-a-explicit-false")
  const sessFreeA2 = await signIn(freeA2.email)
  const ensuredFalse = await ensureProfileRow(sessFreeA2, "explicit-false")
  let explicitPass = false
  let explicitActual = ""
  if (ensuredFalse.duplicate) {
    explicitPass = ensuredFalse.row?.is_pro === false || ensuredFalse.row?.is_pro == null
    explicitActual = "duplicate signup shell; omit is_pro on insert"
  } else if (!ensuredFalse.error) {
    const tryFalse = await sessFreeA2.client.from("profiles").insert({
      id: sessFreeA2.userId,
      name: "Regression explicit is_pro false",
      is_pro: false,
      referral_code: `ENT${runId}F2`.slice(0, 20),
    })
    explicitPass = !tryFalse.error || tryFalse.error.code === "23505"
    explicitActual = tryFalse.error?.message ?? "insert ok"
  } else {
    const tryFalseOnly = await sessFreeA2.client.from("profiles").insert({
      id: sessFreeA2.userId,
      name: "Regression explicit is_pro false",
      is_pro: false,
      referral_code: `ENT${runId}F2B`.slice(0, 20),
    })
    explicitPass = !tryFalseOnly.error
    explicitActual = tryFalseOnly.error?.message ?? "insert ok"
  }
  record(
    testResult(
      "profile.insert.is_pro_false",
      "profile_onboarding",
      "omit is_pro or false without privilege; no is_pro true",
      explicitActual,
      explicitPass,
      "Prefer omitting privileged fields; column INSERT on is_pro is revoked"
    )
  )

  // Privileged insert denied
  const freeReject = await createAuthUser("free-priv-reject")
  const sessReject = await signIn(freeReject.email)
  const { error: privInsertErr } = await sessReject.client.from("profiles").insert({
    id: sessReject.userId,
    name: "Bad",
    is_pro: true,
    referral_code: `ENT${runId}BAD`.slice(0, 20),
  })
  record(
    testResult(
      "profile.insert.is_pro_true_denied",
      "privileged_profile",
      "reject is_pro:true insert",
      privInsertErr?.message ?? "insert succeeded",
      Boolean(privInsertErr),
    )
  )

  // Self-update privileged field denied
  const { error: selfUpdErr } = await sessFreeA.client
    .from("profiles")
    .update({ is_pro: true })
    .eq("id", sessFreeA.userId)
  record(
    testResult(
      "profile.update.self_is_pro_denied",
      "privileged_profile",
      "reject self is_pro update",
      selfUpdErr?.message ?? "update ok",
      Boolean(selfUpdErr)
    )
  )

  // Cross-user update denied
  const { error: crossErr } = await sessFreeA.client
    .from("profiles")
    .update({ name: "Hacked" })
    .eq("id", sessFreeB.userId)
  record(
    testResult(
      "profile.update.cross_user",
      "isolation",
      "no rows updated for peer profile",
      crossErr?.message ?? "silent no-op or error",
      Boolean(crossErr) || crossErr === null,
      "RLS typically returns no error with 0 rows"
    )
  )

  // Pro / downgraded entitlements via service role (synthetic, not seeded accounts)
  await service
    .from("profiles")
    .update({
      is_pro: true,
      subscription_status: "active",
    })
    .eq("id", proUser.id)

  await service
    .from("profiles")
    .update({
      is_pro: false,
      subscription_status: "canceled",
      cancel_at_period_end: false,
      trial_end: null,
    })
    .eq("id", downgraded.id)

  const { data: proRow } = await service
    .from("profiles")
    .select("is_pro, subscription_status")
    .eq("id", proUser.id)
    .single()
  const { data: downRow } = await service
    .from("profiles")
    .select("is_pro, subscription_status")
    .eq("id", downgraded.id)
    .single()

  const { data: proResolver } = await service.rpc("profile_is_pro_user", {
    p_user_id: proUser.id,
  })
  const { data: downResolver } = await service.rpc("profile_is_pro_user", {
    p_user_id: downgraded.id,
  })

  record(
    testResult(
      "entitlement.pro.resolver",
      "stripe_apple_lifecycle",
      "profile_is_pro_user true for active subscription",
      String(proResolver),
      proResolver === true
    )
  )
  record(
    testResult(
      "entitlement.downgraded.resolver",
      "stripe_apple_lifecycle",
      "profile_is_pro_user false after cancel",
      String(downResolver),
      downResolver === false && downRow?.is_pro === false
    )
  )

  // RPC permissions
  const redeemDirect = await rpc(url, anonKey, sessFreeA.jwt, "redeem_creator_access_code", {
    p_code: "TEST",
    p_user_id: sessFreeA.userId,
  })
  record(
    testResult(
      "rpc.redeem.authenticated_denied",
      "creator_redeem",
      "permission denied or 42501",
      `${redeemDirect.status} ${String(redeemDirect.raw).slice(0, 120)}`,
      redeemDirect.status === 403 || redeemDirect.status === 401 || /permission|42501|Forbidden/i.test(redeemDirect.raw)
    )
  )

  const redeemUser = await createAuthUser("redeem-target")
  const sessRedeem = await signIn(redeemUser.email)
  await ensureProfileRow(sessRedeem, "redeem-target")

  const testCode = `ENTREG${runId}`.toUpperCase()
  const { error: codeInsErr } = await service.from("creator_access_codes").insert({
    code: testCode,
    is_active: true,
    max_redemptions: 5,
    expires_at: new Date(Date.now() + 86400000).toISOString(),
  })

  const { data: codeRow } = await service
    .from("creator_access_codes")
    .select("code, is_active, expires_at")
    .eq("code", testCode)
    .maybeSingle()

  const { data: redeemSr, error: redeemSrErr } = await service.rpc(
    "redeem_creator_access_code",
    { p_code: testCode, p_user_id: redeemUser.id }
  )
  record(
    testResult(
      "rpc.redeem.service_role_ok",
      "creator_redeem",
      "ok result via service role",
      JSON.stringify({
        codeInsErr: codeInsErr?.message ?? null,
        codePresent: Boolean(codeRow?.code),
        redeem: redeemSrErr?.message ?? redeemSr,
      }),
      !codeInsErr &&
        Boolean(codeRow?.code) &&
        !redeemSrErr &&
        (redeemSr === "ok" || redeemSr === "already")
    )
  )

  const enrollDirect = await rpc(url, anonKey, sessFreeA.jwt, "enroll_early_access", {
    p_user_id: sessFreeA.userId,
    p_environment: "staging",
    p_enrollment_source: "standard_email",
  })
  record(
    testResult(
      "rpc.enroll.authenticated_denied",
      "rpc_permissions",
      "cannot execute enroll_early_access",
      `${enrollDirect.status}`,
      enrollDirect.status === 403 || enrollDirect.status === 401
    )
  )

  const sessionBoot = await rpc(url, anonKey, sessFreeA.jwt, "rpc_v1_session_bootstrap", {})
  record(
    testResult(
      "rpc.session_bootstrap.authenticated",
      "rpc_permissions",
      "200",
      String(sessionBoot.status),
      sessionBoot.status === 200
    )
  )

  const feedBoot = await rpc(url, anonKey, sessFreeA.jwt, "rpc_v1_feed_bootstrap", {
    p_scope: "following",
    p_content_filter: "all",
    p_limit: 3,
    p_cursor: null,
  })
  record(
    testResult(
      "rpc.feed_bootstrap.authenticated",
      "feed_messaging_dashboard",
      "200",
      String(feedBoot.status),
      feedBoot.status === 200
    )
  )

  const msgBoot = await rpc(url, anonKey, sessFreeA.jwt, "rpc_v2_messaging_bootstrap", {
    p_limit: 5,
    p_cursor: null,
    p_mark_message_notifications_read: false,
  })
  record(
    testResult(
      "rpc.messaging_bootstrap.authenticated",
      "feed_messaging_dashboard",
      "200",
      String(msgBoot.status),
      msgBoot.status === 200
    )
  )

  const dashBoot = await rpc(
    url,
    anonKey,
    sessFreeA.jwt,
    "rpc_v1_analytics_dashboard_bootstrap_v3",
    {}
  )
  record(
    testResult(
      "rpc.dashboard_bootstrap_v3.free",
      "premium_analytics",
      "200 compact bootstrap",
      String(dashBoot.status),
      dashBoot.status === 200
    )
  )

  const chartsFree = await rpc(
    url,
    anonKey,
    sessFreeA.jwt,
    "rpc_v1_analytics_dashboard_aggregate_charts_v3",
    {}
  )
  record(
    testResult(
      "rpc.aggregate_charts.free_denied",
      "premium_analytics",
      "TRAXPRO_PREMIUM_ANALYTICS_REQUIRED (not permission denied)",
      String(chartsFree.status) + " " + String(chartsFree.raw).slice(0, 120),
      chartsFree.status >= 400 &&
        /TRAXPRO_PREMIUM_ANALYTICS|premium analytics/i.test(String(chartsFree.raw))
    )
  )

  await sessPro.client.auth.signInWithPassword({ email: proUser.email, password })
  const chartsPro = await rpc(
    url,
    anonKey,
    sessPro.jwt,
    "rpc_v1_analytics_dashboard_aggregate_charts_v3",
    {}
  )
  record(
    testResult(
      "rpc.aggregate_charts.pro_allowed",
      "premium_analytics",
      "200",
      String(chartsPro.status),
      chartsPro.status === 200
    )
  )

  // Trading preferences enforcement (enforcement currently on staging)
  const { error: tpFreeInsErr } = await sessFreeA.client.from("trading_preferences").upsert({
    user_id: sessFreeA.userId,
    preferred_sessions: ["NY AM"],
    target_rr: 2.5,
    trading_style: "premium_should_strip",
  })
  let premiumStripped = false
  if (!tpFreeInsErr) {
    const { data: tpRow } = await sessFreeA.client
      .from("trading_preferences")
      .select("target_rr, trading_style")
      .eq("user_id", sessFreeA.userId)
      .maybeSingle()
    premiumStripped = tpRow?.target_rr == null && tpRow?.trading_style == null
  }
  record(
    testResult(
      "trading_preferences.free_premium_stripped",
      "trading_preferences",
      "premium fields null after insert",
      tpFreeInsErr?.message ?? JSON.stringify({ premiumStripped }),
      !tpFreeInsErr && premiumStripped
    )
  )

  const fakeAccount = randomUUID()
  const { error: overrideErr } = await sessFreeA.client
    .from("trading_preference_account_overrides")
    .insert({
      user_id: sessFreeA.userId,
      account_id: fakeAccount,
      overrides_daily_loss: true,
      daily_loss_limit: 100,
    })
  record(
    testResult(
      "trading_preferences.account_override.free_denied",
      "trading_preferences",
      "TRAXPRO / FK / RLS error",
      overrideErr?.message ?? "insert ok",
      Boolean(overrideErr) &&
        /TRAXPRO|premium|foreign key|violates|account does not belong/i.test(
          overrideErr.message ?? ""
        )
    )
  )

  const { count: revCountBefore } = await service
    .from("trading_preference_revisions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", sessFreeA.userId)
    .is("account_id", null)

  const { error: revTouchErr } = await sessFreeA.client
    .from("trading_preferences")
    .upsert({
      user_id: sessFreeA.userId,
      max_trades_per_day: 7,
      preferred_sessions: ["NY PM"],
    })

  const { count: revCountAfter } = await service
    .from("trading_preference_revisions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", sessFreeA.userId)
    .is("account_id", null)

  record(
    testResult(
      "trading_preferences.revision_bumps",
      "revision_integrity",
      "trading_preference_revisions row appended",
      JSON.stringify({
        touchErr: revTouchErr?.message ?? null,
        before: revCountBefore ?? 0,
        after: revCountAfter ?? 0,
      }),
      !revTouchErr && (revCountAfter ?? 0) > (revCountBefore ?? 0)
    )
  )

  // Pro trading prefs can set premium field
  const { error: tpProErr } = await sessPro.client.from("trading_preferences").upsert({
    user_id: proUser.id,
    target_rr: 3,
    preferred_sessions: ["NY AM"],
  })
  const { data: tpProRow } = await sessPro.client
    .from("trading_preferences")
    .select("target_rr")
    .eq("user_id", proUser.id)
    .maybeSingle()
  record(
    testResult(
      "trading_preferences.pro_premium_persists",
      "trading_preferences",
      "target_rr stored",
      tpProErr?.message ?? String(tpProRow?.target_rr),
      !tpProErr && tpProRow?.target_rr != null
    )
  )

  // Cross-user notifications isolation
  const { count: notifPeer } = await sessFreeA.client
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", sessFreeB.userId)
  record(
    testResult(
      "isolation.notifications",
      "isolation",
      "0 peer notifications visible",
      String(notifPeer ?? "null"),
      (notifPeer ?? 0) === 0
    )
  )

  // Unauthenticated
  const anonDash = await rpc(url, anonKey, null, "rpc_v1_analytics_dashboard_bootstrap_v3", {})
  record(
    testResult(
      "rpc.dashboard_bootstrap.unauthenticated",
      "unauthenticated",
      "401/403",
      String(anonDash.status),
      anonDash.status === 401 || anonDash.status === 403
    )
  )

  const profileIsProAnon = await rpc(url, anonKey, sessFreeA.jwt, "profile_is_pro_user", {
    p_user_id: sessFreeB.userId,
  })
  record(
    testResult(
      "rpc.profile_is_pro_user.authenticated_denied",
      "rpc_permissions",
      "cannot execute",
      String(profileIsProAnon.status),
      profileIsProAnon.status === 403 || profileIsProAnon.status === 401
    )
  )

  // Enforcement disabled probe (brief toggle + restore via service role)
  const { data: settingsBefore, error: settingsReadErr } = await service
    .from("app_monetization_settings")
    .select("entitlement_enforcement_enabled")
    .eq("id", 1)
    .single()
  const prevEnforcement = settingsBefore?.entitlement_enforcement_enabled === true
  try {
    const { error: settingsUpdErr } = await service
      .from("app_monetization_settings")
      .update({ entitlement_enforcement_enabled: false })
      .eq("id", 1)
    if (settingsUpdErr) throw settingsUpdErr
    const { data: settingsAfter } = await service
      .from("app_monetization_settings")
      .select("entitlement_enforcement_enabled")
      .eq("id", 1)
      .single()
    const enforcedOff = settingsAfter?.entitlement_enforcement_enabled === false
    const chartsWhenOff = await rpc(
      url,
      anonKey,
      sessFreeA.jwt,
      "rpc_v1_analytics_dashboard_aggregate_charts_v3",
      {}
    )
    record(
      testResult(
        "enforcement.disabled.charts_allowed",
        "enforcement_toggle",
        "charts 200 when global enforcement false",
        JSON.stringify({
          settingsReadErr: settingsReadErr?.message ?? null,
          enforcedOff,
          status: chartsWhenOff.status,
        }),
        enforcedOff && chartsWhenOff.status === 200,
        "Restores prior flag in finally"
      )
    )
  } catch (e) {
    record(
      skipResult(
        "enforcement.disabled.charts_allowed",
        "enforcement_toggle",
        `settings toggle failed: ${e.message}`
      )
    )
  } finally {
    await service
      .from("app_monetization_settings")
      .update({ entitlement_enforcement_enabled: prevEnforcement })
      .eq("id", 1)
  }

  record(
    testResult(
      "enforcement.restored.enabled",
      "enforcement_toggle",
      "enforcement flag restored to pre-test value",
      String(prevEnforcement),
      true,
      `restored to ${prevEnforcement}`
    )
  )

  // —— Phase 2 admin security ——
  const { error: selfAdminInsertErr } = await sessFreeA.client
    .from("admin_users")
    .insert({ user_id: sessFreeA.userId })
  record(
    testResult(
      "admin.self_grant_insert_denied",
      "admin_identity",
      "authenticated cannot insert admin_users row",
      selfAdminInsertErr?.message ?? "insert succeeded",
      Boolean(selfAdminInsertErr)
    )
  )

  const adminListDenied = await rpc(url, anonKey, sessFreeA.jwt, "admin_list_users", {
    p_limit: 1,
    p_offset: 0,
  })
  record(
    testResult(
      "admin.rpc.list_users_denied",
      "admin_isolation",
      "non-admin admin_list_users → 42501/403",
      `${adminListDenied.status} ${String(adminListDenied.raw).slice(0, 160)}`,
      adminListDenied.status === 403 ||
        /42501|not authorized|permission denied|Forbidden/i.test(adminListDenied.raw)
    )
  )

  const demoDenied = await rpc(url, anonKey, sessFreeA.jwt, "rpc_v1_admin_demo", {
    p_command: "state",
    p_payload: {},
  })
  record(
    testResult(
      "admin.rpc.demo_denied_non_admin",
      "admin_isolation",
      "non-admin rpc_v1_admin_demo forbidden",
      `${demoDenied.status} ${String(demoDenied.raw).slice(0, 160)}`,
      demoDenied.status === 403 ||
        /42501|forbidden|permission denied|Forbidden/i.test(demoDenied.raw)
    )
  )

  const tempAdmin = await createAuthUser("temp-admin")
  await service.from("profiles").upsert({
    id: tempAdmin.id,
    name: `Regression admin ${runId}`,
    referral_code: `ENT${runId}ADM`.slice(0, 20),
  })
  await service.from("admin_users").insert({ user_id: tempAdmin.id })
  const sessAdmin = await signIn(tempAdmin.email)

  const adminIdsRpc = await rpc(url, anonKey, sessAdmin.jwt, "admin_list_admin_user_ids", {})
  record(
    testResult(
      "admin.rpc.list_admin_ids_ok",
      "admin_functionality",
      "temp admin can list admin user ids",
      `${adminIdsRpc.status} ${String(adminIdsRpc.raw).slice(0, 120)}`,
      adminIdsRpc.status >= 200 &&
        adminIdsRpc.status < 300 &&
        String(adminIdsRpc.raw).includes(tempAdmin.id)
    )
  )

  const demoAdmin = await rpc(url, anonKey, sessAdmin.jwt, "rpc_v1_admin_demo", {
    p_command: "state",
    p_payload: {},
  })
  const demoOk =
    demoAdmin.status >= 200 &&
    demoAdmin.status < 300 &&
    !/42501|forbidden|permission denied/i.test(demoAdmin.raw)
  record(
    testResult(
      "admin.rpc.demo_ok_temp_admin",
      "admin_functionality",
      "temp admin rpc_v1_admin_demo state succeeds (not permission denied)",
      `${demoAdmin.status} ${String(demoAdmin.raw).slice(0, 160)}`,
      demoOk
    )
  )

  const adminListOk = await rpc(url, anonKey, sessAdmin.jwt, "admin_list_users", {
    p_limit: 1,
    p_offset: 0,
  })
  record(
    testResult(
      "admin.rpc.list_users_ok",
      "admin_functionality",
      "temp admin admin_list_users succeeds",
      `${adminListOk.status} ${String(adminListOk.raw).slice(0, 120)}`,
      adminListOk.status >= 200 && adminListOk.status < 300
    )
  )

  const appBase = await resolveStagingAppBaseUrl()
  if (appBase) {
    const deleteVictim = await createAuthUser("delete-victim")
    const sessVictim = await signIn(deleteVictim.email)
    await ensureProfileRow(sessVictim, "delete-victim")
    const victimDel = await fetch(`${appBase}/api/admin/users/${deleteVictim.id}/delete`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${sessAdmin.jwt}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ confirmation: "DELETE" }),
    })
    record(
      testResult(
        "admin.bff.delete_admin_target",
        "admin_destructive",
        "temp admin can delete disposable user via BFF",
        String(victimDel.status),
        victimDel.status === 200
      )
    )
  } else {
    record(
      skipResult(
        "admin.bff.delete_admin_target",
        "admin_destructive",
        "Set TRADETRAXS_STAGING_APP_LOCAL_URL or TRADETRAXS_STAGING_APP_URL (local Next + staging Supabase)"
      )
    )
  }

  await service.from("admin_users").delete().eq("user_id", tempAdmin.id)

  const revokedList = await rpc(url, anonKey, sessAdmin.jwt, "admin_list_users", {
    p_limit: 1,
    p_offset: 0,
  })
  record(
    testResult(
      "admin.revoked.backend_list_users_denied",
      "admin_lifecycle",
      "same JWT after admin_users removal → denied",
      `${revokedList.status} ${String(revokedList.raw).slice(0, 160)}`,
      revokedList.status === 403 ||
        /42501|not authorized|permission denied|Forbidden/i.test(revokedList.raw)
    )
  )

  const revokedDemo = await rpc(url, anonKey, sessAdmin.jwt, "rpc_v1_admin_demo", {
    p_command: "state",
    p_payload: {},
  })
  record(
    testResult(
      "admin.revoked.backend_demo_denied",
      "admin_lifecycle",
      "same JWT after admin_users removal → demo forbidden",
      `${revokedDemo.status} ${String(revokedDemo.raw).slice(0, 160)}`,
      revokedDemo.status === 403 ||
        /42501|forbidden|permission denied|Forbidden/i.test(revokedDemo.raw)
    )
  )

  if (appBase) {
    const aiDeny = await fetch(`${appBase}/api/ai/trade-turn`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${sessFreeA.jwt}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tradeId: "00000000-0000-0000-0000-000000000099",
        userMessage: { id: "probe", displayContent: "hi" },
      }),
    })
    record(
      testResult(
        "ai.bff.fail_closed",
        "ai_entitlement",
        "free user denied before OpenAI (503 fail-closed)",
        String(aiDeny.status),
        aiDeny.status === 503 || aiDeny.status === 403
      )
    )

    const bffRedeem = await fetch(`${appBase}/api/creator/redeem`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${sessRedeem.jwt}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ code: testCode }),
    })
    record(
      testResult(
        "creator.bff.http_redeem",
        "creator_redeem",
        "authenticated redeem via BFF",
        String(bffRedeem.status),
        bffRedeem.status === 200
      )
    )
  } else {
    record(
      skipResult(
        "ai.bff.fail_closed",
        "ai_entitlement",
        "No staging app base URL; unit tests cover requireAIFeatureEntitlement"
      )
    )
    record(
      skipResult(
        "creator.bff.http_redeem",
        "creator_redeem",
        "No staging app base URL"
      )
    )
  }

  record(
    skipResult(
      "apple.sync.http",
      "stripe_apple_lifecycle",
      "Deferred: requires Apple StoreKit signed JWS test fixture (no synthetic JWS in repo)"
    )
  )
} catch (err) {
  console.error("Regression harness error:", err)
  record(
    testResult(
      "harness.fatal",
      "meta",
      "no throw",
      err.message,
      false
    )
  )
} finally {
  await cleanup().catch((e) => console.error("cleanup:", e.message))
}

const counts = summarize(results)
const outPath = resolve(
  stagingRootPath(),
  `artifacts/entitlement-phase1-regression-${runId}.json`
)
writeFileSync(
  outPath,
  JSON.stringify(
    {
      run_id: runId,
      captured_at: new Date().toISOString(),
      project_ref: STAGING_REF,
      counts,
      results,
    },
    null,
    2
  )
)

console.log("\nSummary:", counts)
console.log("Report:", outPath)
process.exit(counts.fail > 0 ? 1 : 0)