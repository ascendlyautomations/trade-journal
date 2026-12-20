#!/usr/bin/env node
/**
 * Phase 2B — Stripe test-mode lifecycle (staging DB flag toggle + HTTP only).
 * Restores original web_paywall_enabled after run.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { resolve } from "node:path"
import { createClient } from "@supabase/supabase-js"
import { loadStagingDotEnv, assertStagingSupabaseUrl, stagingRootPath } from "./lib/load-staging-env.mjs"
import { resolveStagingAppBaseUrl } from "./lib/staging-app-http.mjs"

function mergeRootEnv() {
  for (const p of [
    resolve(stagingRootPath(), ".env.local"),
    resolve(stagingRootPath(), "../../.env.local"),
  ]) {
    try {
      for (const line of readFileSync(p, "utf8").split("\n")) {
        if (!line || line.startsWith("#") || !line.includes("=")) continue
        const i = line.indexOf("=")
        const k = line.slice(0, i).trim()
        if (!process.env[k]) process.env[k] = line.slice(i + 1).trim()
      }
    } catch {
      /* skip */
    }
  }
}

loadStagingDotEnv()
mergeRootEnv()
const stagingRef = assertStagingSupabaseUrl()
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const admin = createClient(url, serviceKey, { auth: { persistSession: false } })

const sk = process.env.STRIPE_SECRET_KEY ?? ""
const report = {
  package: "rc-phase2b-stripe-lifecycle",
  staging_ref: stagingRef,
  stripe_secret_mode: sk.startsWith("sk_test_") ? "test" : sk ? "non_test_or_unknown" : "missing",
  ok: true,
  checks: {},
  original_paywall: null,
}
const errors = []
function mark(name, ok, detail) {
  report.checks[name] = { ok, ...detail }
  if (!ok) {
    report.ok = false
    errors.push(name)
  }
}

if (!sk.startsWith("sk_test_")) {
  mark("stripe_test_credentials", false, { reason: "STRIPE_SECRET_KEY missing or not sk_test_" })
  const outPath = writeReport(report, errors)
  console.log(JSON.stringify({ ok: false, artifact: outPath, errors }, null, 2))
  process.exit(2)
}
mark("stripe_test_credentials", true, {})

const { data: settingsBefore } = await admin
  .from("app_monetization_settings")
  .select("web_paywall_enabled")
  .limit(1)
  .maybeSingle()
report.original_paywall = settingsBefore?.web_paywall_enabled ?? false
mark("record_original_paywall", true, { value: report.original_paywall })

const { error: enableErr } = await admin
  .from("app_monetization_settings")
  .update({ web_paywall_enabled: true })
  .not("id", "is", null)
mark("staging_enable_paywall", !enableErr, { code: enableErr?.code })

const base = await resolveStagingAppBaseUrl()
if (!base) {
  mark("staging_app_reachable", false, {})
} else {
  mark("staging_app_reachable", true, { base })
}

const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8"),
)
const free = cred.accounts.find((a) => a.role === "free_trader")
const auth = createClient(url, anonKey)
const { data: signIn } = await auth.auth.signInWithPassword({
  email: free.email,
  password: free.password,
})
const token = signIn.session.access_token

const configRes = await fetch(`${base}/api/billing/config`, {
  headers: { Authorization: `Bearer ${token}` },
})
const configBody = await configRes.json().catch(() => ({}))
mark("paywall_enabled_via_api", configRes.ok && configBody.webPaywallEnabled === true, {
  status: configRes.status,
  webPaywallEnabled: configBody.webPaywallEnabled,
})

const checkoutRes = await fetch(`${base}/api/create-checkout-session`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ billingInterval: "monthly" }),
})
const checkoutBody = await checkoutRes.json().catch(() => ({}))
const isStripeUrl =
  typeof checkoutBody.url === "string" && checkoutBody.url.includes("checkout.stripe.com")
mark("checkout_session_created", checkoutRes.status === 200 && isStripeUrl, {
  status: checkoutRes.status,
  code: checkoutBody.code ?? checkoutBody.error,
  hasStripeUrl: isStripeUrl,
})

const portalRes = await fetch(`${base}/api/create-portal-session`, {
  method: "POST",
  headers: { Authorization: `Bearer ${token}` },
})
const portalBody = await portalRes.json().catch(() => ({}))
mark("portal_session", portalRes.status === 200 || portalRes.status === 400, {
  status: portalRes.status,
  hasUrl: Boolean(portalBody.url),
  error: portalBody.error,
})

report.untested = [
  "webhook_delivery — requires Stripe CLI or dashboard event to reachable staging URL",
  "checkout_completion_settlement — hosted Checkout + webhook not automated this pass",
  "duplicate_subscription_guard",
  "past_due_simulation",
  "trial_eligibility_e2e",
  "membership_lifecycle_settings_ui_under_live_stripe_states",
]

const restoreValue = report.original_paywall
const { error: restoreErr } = await admin
  .from("app_monetization_settings")
  .update({ web_paywall_enabled: restoreValue })
  .not("id", "is", null)
mark("restore_original_paywall", !restoreErr, { restored: restoreValue, code: restoreErr?.code })

const configAfter = await fetch(`${base}/api/billing/config`, {
  headers: { Authorization: `Bearer ${token}` },
}).then((r) => r.json().catch(() => ({})))
mark("paywall_restored", configAfter.webPaywallEnabled === restoreValue, {
  webPaywallEnabled: configAfter.webPaywallEnabled,
})

function writeReport(r, errs) {
  const outDir = resolve(stagingRootPath(), "artifacts")
  mkdirSync(outDir, { recursive: true })
  const outPath = resolve(outDir, `rc-phase2b-stripe-${Date.now()}.json`)
  writeFileSync(outPath, JSON.stringify({ ...r, errors: errs, artifact: outPath }, null, 2))
  return outPath
}

const outPath = writeReport(report, errors)
console.log(JSON.stringify({ ok: report.ok, artifact: outPath, errors }, null, 2))
process.exit(report.ok ? 0 : 1)