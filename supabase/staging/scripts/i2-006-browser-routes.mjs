#!/usr/bin/env node
/**
 * I2-006 — production-mode local browser route timing (sanitized output).
 * Requires: `npm run build`, `HOSTNAME=127.0.0.1 PORT=3010 npm run start`, playwright chromium.
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { execSync } from "node:child_process"
import { chromium } from "playwright"
import { createClient } from "@supabase/supabase-js"
import { loadStagingDotEnv, stagingRootPath } from "./lib/load-staging-env.mjs"

loadStagingDotEnv()

const authClient = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)

const baseUrl = process.env.I2_006_BASE_URL ?? "http://127.0.0.1:3010"
const viewport = { width: 1440, height: 900 }
const reps = Math.max(1, Math.min(5, Number(process.env.I2_006_BROWSER_REPS) || 3))

const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8")
)
const primary = cred.accounts.find((a) => a.role === "primary_pro")

function gitCommit() {
  try {
    return execSync("git rev-parse HEAD", {
      cwd: resolve(stagingRootPath(), "../.."),
      encoding: "utf8",
    }).trim()
  } catch {
    return "unknown"
  }
}

function median(nums) {
  const s = [...nums].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2)
}

function attachSupabaseObserver(page) {
  const obs = { rest: 0, rpc: 0, total: 0, bytes: 0, urls: new Set() }
  const handler = (res) => {
    const url = res.url()
    if (!url.includes("supabase.co")) return
    const key = res.request().method() + " " + url.split("?")[0]
    if (obs.urls.has(key)) return
    obs.urls.add(key)
    obs.total += 1
    if (url.includes("/rest/v1/rpc/")) obs.rpc += 1
    else if (url.includes("/rest/v1/")) obs.rest += 1
    const len = Number(res.headers()["content-length"])
    if (Number.isFinite(len)) obs.bytes += len
  }
  page.on("response", handler)
  return () => {
    page.off("response", handler)
    return {
      deduped_request_count: obs.total,
      rpc_count: obs.rpc,
      rest_count: obs.rest,
      transferred_bytes: obs.bytes,
    }
  }
}

async function measureRoute(page, path, readyHeading) {
  const detach = attachSupabaseObserver(page)
  const t0 = performance.now()
  await page.goto(`${baseUrl}${path}`, { waitUntil: "domcontentloaded", timeout: 120_000 })
  if (readyHeading) {
    await page.getByRole("heading", { name: readyHeading }).first().waitFor({
      timeout: 120_000,
    })
  }
  const ms = Math.round(performance.now() - t0)
  const net = detach()
  return { primary_usable_ms: ms, ...net }
}

const { data: signInData, error: signInError } = await authClient.auth.signInWithPassword({
  email: primary.email,
  password: primary.password,
})
if (signInError || !signInData.session) {
  console.log(JSON.stringify({ ok: false, error: signInError?.message ?? "sign_in" }, null, 2))
  process.exit(1)
}
const projectRef = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname.split(".")[0]
const storageKey = `sb-${projectRef}-auth-token`
const persisted = {
  access_token: signInData.session.access_token,
  refresh_token: signInData.session.refresh_token,
  expires_at: signInData.session.expires_at,
  expires_in: signInData.session.expires_in,
  token_type: signInData.session.token_type,
  user: signInData.session.user,
}

const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ viewport })
await context.addInitScript(
  ({ key, value }) => {
    localStorage.setItem(key, value)
  },
  { key: storageKey, value: JSON.stringify(persisted) }
)
const page = await context.newPage()

const startupDetach = attachSupabaseObserver(page)
const loginStart = performance.now()
await page.goto(`${baseUrl}/dashboard`, {
  waitUntil: "domcontentloaded",
  timeout: 120_000,
})
await page
  .getByRole("heading", { name: "Dashboard" })
  .first()
  .waitFor({ state: "visible", timeout: 120_000 })
const coldStartup = {
  primary_usable_ms: Math.round(performance.now() - loginStart),
  ...startupDetach(),
}

const routes = [
  { name: "dashboard", path: "/dashboard", readyHeading: "Dashboard" },
  { name: "trades", path: "/trades", readyHeading: "Trades" },
  { name: "calendar", path: "/calendar", readyHeading: "Calendar" },
  { name: "feed", path: "/feed", readyHeading: "Feed" },
  { name: "messages", path: "/messages", readyHeading: "Messages" },
  { name: "community", path: "/community", readyHeading: "Trade Rooms" },
  { name: "notifications", path: "/notifications", readyHeading: "Activity" },
]

const routeResults = {}
for (const route of routes) {
  const cold = []
  const warm = []
  let lastCold = null
  let lastWarm = null
  for (let i = 0; i < reps; i += 1) {
    lastCold = await measureRoute(page, route.path, route.readyHeading)
    cold.push(lastCold.primary_usable_ms)
    lastWarm = await measureRoute(page, route.path, route.readyHeading)
    warm.push(lastWarm.primary_usable_ms)
  }
  routeResults[route.name] = {
    cold: {
      median_ms: median(cold),
      min_ms: Math.min(...cold),
      max_ms: Math.max(...cold),
      last_sample: lastCold,
    },
    warm: {
      median_ms: median(warm),
      min_ms: Math.min(...warm),
      max_ms: Math.max(...warm),
      last_sample: lastWarm,
    },
  }
}

const userAgent = await page.evaluate(() => navigator.userAgent)
const displayedNetPnl = await page
  .locator("text=NET P&L")
  .first()
  .locator("xpath=..")
  .innerText()
  .catch(() => null)

await browser.close()

const report = {
  package: "I2-006-browser",
  commit: gitCommit(),
  measurement_timestamp_utc: new Date().toISOString(),
  base_url: baseUrl,
  viewport,
  repetitions: reps,
  fixture_identity: "wp000e primary_pro",
  browser_user_agent: userAgent,
  network: "local prod server → staging Supabase (not throttled)",
  cache_state: "fresh context per run; warm = immediate revisit",
  feature_flags: "build-time defaults (feed/messages ON; dashboardAnalyticsV3 OFF unless env baked)",
  cold_auth_startup: coldStartup,
  routes: routeResults,
  financial_smoke: {
    dashboard_net_pnl_visible: displayedNetPnl?.includes("6,769.73") ?? false,
  },
  legacy_vs_v2_browser: {
    status: "unavailable_single_build",
    note: "Legacy comparison requires second build with NEXT_PUBLIC_BACKEND_V2_* ladder or localStorage toggles between runs.",
  },
}

console.log(JSON.stringify(report, null, 2))