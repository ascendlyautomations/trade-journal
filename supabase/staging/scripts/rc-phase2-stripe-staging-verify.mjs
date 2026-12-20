#!/usr/bin/env node
/**
 * Phase 2 RC — Stripe test-mode surfaces against local staging-backed Next (no live charges).
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { resolve } from "node:path"
import { createClient } from "@supabase/supabase-js"
import { loadStagingDotEnv, assertStagingSupabaseUrl, stagingRootPath } from "./lib/load-staging-env.mjs"
import { resolveStagingAppBaseUrl } from "./lib/staging-app-http.mjs"

loadStagingDotEnv()
const stagingRef = assertStagingSupabaseUrl()
const baseUrl = await resolveStagingAppBaseUrl()
if (!baseUrl) {
  console.error(JSON.stringify({ ok: false, error: "staging_app_unreachable", hint: ":3001" }))
  process.exit(2)
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8"),
)

const report = {
  package: "rc-phase2-stripe-staging-verify",
  staging_ref: stagingRef,
  app_base_url: baseUrl,
  ok: true,
  checks: {},
}
const errors = []

function mark(name, ok, detail) {
  report.checks[name] = { ok, ...detail }
  if (!ok) {
    report.ok = false
    errors.push(name)
  }
}

async function signIn(role) {
  const account = cred.accounts.find((a) => a.role === role)
  const auth = createClient(url, anonKey, { auth: { persistSession: false } })
  const { data, error } = await auth.auth.signInWithPassword({
    email: account.email,
    password: account.password,
  })
  if (error) throw error
  return data.session.access_token
}

const pricingRes = await fetch(`${baseUrl}/pricing`, { cache: "no-store" })
mark("pricing_page", pricingRes.ok, { status: pricingRes.status })

const cancelRes = await fetch(`${baseUrl}/checkout/canceled`, { cache: "no-store" })
mark("checkout_canceled_route", cancelRes.ok, { status: cancelRes.status })

const successRes = await fetch(`${baseUrl}/checkout/success`, { cache: "no-store" })
mark("checkout_success_route_no_session", successRes.status === 200 || successRes.status === 307, {
  status: successRes.status,
})

const freeToken = await signIn("free_trader")

const configRes = await fetch(`${baseUrl}/api/billing/config`, {
  headers: { Authorization: `Bearer ${freeToken}` },
  cache: "no-store",
})
const configBody = await configRes.json().catch(() => ({}))
mark("billing_config", configRes.ok, {
  status: configRes.status,
  webPaywallEnabled: configBody.webPaywallEnabled,
})
const entRes = await fetch(`${baseUrl}/api/billing/entitlement`, {
  headers: { Authorization: `Bearer ${freeToken}` },
  cache: "no-store",
})
const entBody = await entRes.json().catch(() => ({}))
mark("entitlement_free", entRes.ok && entBody.traxProActive === false, {
  traxProActive: entBody.traxProActive,
  source: entBody.source,
})

const checkoutRes = await fetch(`${baseUrl}/api/create-checkout-session`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${freeToken}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ billingInterval: "monthly" }),
})
const checkoutBody = await checkoutRes.json().catch(() => ({}))
const allowedStatuses = [200, 503]
mark("checkout_session_guard", allowedStatuses.includes(checkoutRes.status), {
  status: checkoutRes.status,
  code: checkoutBody.code ?? checkoutBody.error ?? null,
  hasUrl: Boolean(checkoutBody.url),
})

const proToken = await signIn("primary_pro")
const proEnt = await fetch(`${baseUrl}/api/billing/entitlement`, {
  headers: { Authorization: `Bearer ${proToken}` },
  cache: "no-store",
})
const proBody = await proEnt.json().catch(() => ({}))
mark("entitlement_pro_primary", proEnt.ok && proBody.traxProActive === true, {
  traxProActive: proBody.traxProActive,
  source: proBody.source,
})

report.errors = errors
const outDir = resolve(stagingRootPath(), "artifacts")
mkdirSync(outDir, { recursive: true })
const outPath = resolve(outDir, `rc-phase2-stripe-${Date.now()}.json`)
writeFileSync(outPath, JSON.stringify({ ...report, artifact: outPath }, null, 2))
console.log(JSON.stringify({ ok: report.ok, artifact: outPath, errors, webPaywallEnabled: configBody.webPaywallEnabled }, null, 2))
process.exit(report.ok ? 0 : 1)