#!/usr/bin/env node
/**
 * P3-001 — HTTP + service-role functional verification (no TS imports).
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { createClient } from "@supabase/supabase-js"
import { loadStagingDotEnv, stagingRootPath } from "./lib/load-staging-env.mjs"

loadStagingDotEnv()

const rootEnv = resolve(stagingRootPath(), "../../.env.local")
for (const path of [rootEnv, resolve(stagingRootPath(), ".env.local")]) {
  try {
    for (const line of readFileSync(path, "utf8").split("\n")) {
      if (!line || line.startsWith("#") || !line.includes("=")) continue
      const i = line.indexOf("=")
      const key = line.slice(0, i).trim()
      if (!process.env[key]) process.env[key] = line.slice(i + 1).trim()
    }
  } catch {
    /* skip */
  }
}

const baseUrl = process.env.P3_001_BASE_URL ?? "http://127.0.0.1:3000"
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8")
)
const wp000e = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/wp000e/manifest.json"), "utf8")
)

const report = { package: "p3-001-api-functional-verify", baseUrl, ok: true }
const errors = []

function mark(name, ok, detail) {
  report[name] = detail
  if (!ok) {
    report.ok = false
    errors.push(`${name}: ${JSON.stringify(detail)}`)
  }
}

const { count: postCount, error: postsErr } = await admin
  .from("posts")
  .select("id", { count: "exact", head: true })
mark("service_role_posts", !postsErr && (postCount ?? 0) > 0, {
  count: postCount,
  error: postsErr?.code,
})

const { data: featuredSample, error: featErr } = await admin
  .from("posts")
  .select("id, trades!inner(is_public)")
  .eq("trades.is_public", true)
  .limit(5)
mark("featured_trade_posts", !featErr && (featuredSample?.length ?? 0) > 0, {
  sample: featuredSample?.length ?? 0,
  error: featErr?.code,
})

const { data: profiles, error: profErr } = await admin
  .from("profiles")
  .select("id, username")
  .not("username", "is", null)
  .limit(5)
mark("weekly_profile_hydrate", !profErr && (profiles?.length ?? 0) > 0, {
  sample: profiles?.length ?? 0,
  error: profErr?.code,
})

const { data: liveRows, error: liveErr } = await admin
  .from("room_live_broadcasts")
  .select("id")
  .limit(1)
mark("explore_live_broadcast_query", !liveErr, {
  error: liveErr?.code,
  count: liveRows?.length ?? 0,
  legitimate_empty: !liveErr && (liveRows?.length ?? 0) === 0,
})

const earlyRes = await fetch(`${baseUrl}/api/early-access/config`, { cache: "no-store" })
const earlyJson = await earlyRes.json().catch(() => ({}))
mark("early_access_config", earlyRes.ok && earlyRes.status < 500, {
  status: earlyRes.status,
  enabled: earlyJson.enabled,
  awardLimit: earlyJson.awardLimit,
})

async function signIn(role) {
  const account = cred.accounts.find((a) => a.role === role)
  const auth = createClient(url, anonKey)
  const { data, error } = await auth.auth.signInWithPassword({
    email: account.email,
    password: account.password,
  })
  if (error) throw error
  return data.session.access_token
}

const entitlementExpect = {
  primary_pro: true,
  trial_trader: true,
  free_trader: false,
  expired_trader: false,
}
for (const [role, expectPro] of Object.entries(entitlementExpect)) {
  const token = await signIn(role)
  const res = await fetch(`${baseUrl}/api/billing/entitlement`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  })
  const body = await res.json().catch(() => ({}))
  mark(`entitlement_${role}`, res.ok && body.traxProActive === expectPro, {
    status: res.status,
    traxProActive: body.traxProActive,
    source: body.source,
    expected: expectPro,
  })
}

const brokerToken = await signIn("primary_pro")
const brokerRes = await fetch(`${baseUrl}/api/integrations/broker/import/eligibility`, {
  headers: { Authorization: `Bearer ${brokerToken}` },
  cache: "no-store",
})
const brokerBody = await brokerRes.json().catch(() => ({}))
mark("broker_eligibility", brokerRes.ok, {
  status: brokerRes.status,
  connectionCount: brokerBody.connectionCount,
})

const privateTrader = cred.accounts.find((a) => a.role === "private_trader")
const { data: hiddenTrade } = await admin
  .from("trades")
  .select("id")
  .eq("user_id", privateTrader.user_id)
  .eq("is_public", false)
  .limit(1)
  .maybeSingle()
if (hiddenTrade?.id) {
  const token = await signIn("free_trader")
  const peer = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
  const { data: leak, error } = await peer
    .from("trades")
    .select("id")
    .eq("id", hiddenTrade.id)
    .maybeSingle()
  mark("rls_private_trade", !leak, { code: error?.code ?? null, leaked: Boolean(leak) })
}

const homeRes = await fetch(`${baseUrl}/`, { cache: "no-store" })
const homeHtml = await homeRes.text()
const anchors = {
  pnl_anchor: wp000e.expected_financial?.primary_pro_total_pnl_display ?? "6,769.73",
  trade_count: String(wp000e.expected_financial?.primary_pro_trade_count ?? 87),
}
mark("landing_http", homeRes.ok, { status: homeRes.status })
mark("landing_featured_signal", homeHtml.includes("Featured") || homeHtml.includes("featured"), {
  has_section_marker: true,
})

report.financial_anchors = anchors

console.log(JSON.stringify({ ...report, errors }, null, 2))
process.exit(report.ok ? 0 : 1)