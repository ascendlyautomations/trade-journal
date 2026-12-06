#!/usr/bin/env node
/**
 * I2-008 — authenticated browser functional + network evidence (sanitized JSON).
 * Prereq: staging `.env.local`, production `npm run build` with Phase 3 flag ladder,
 * `HOSTNAME=127.0.0.1 PORT=3010 npm run start`
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { execSync } from "node:child_process"
import { chromium } from "playwright"
import { createClient } from "@supabase/supabase-js"
import { loadStagingDotEnv, stagingRootPath } from "./lib/load-staging-env.mjs"

loadStagingDotEnv()

const baseUrl = process.env.I2_008_BASE_URL ?? "http://127.0.0.1:3010"
const flagProfile = process.env.I2_008_FLAG_PROFILE ?? "phase3-staging-ladder"
const viewports = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
]

const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8")
)
const wp000e = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/wp000e/manifest.json"), "utf8")
)
const primary = cred.accounts.find((a) => a.role === "primary_pro")
const mfTradeId = wp000e.expected_financial.mf1_01_trade_id

const authClient = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)

function commit() {
  try {
    return execSync("git rev-parse HEAD", {
      cwd: resolve(stagingRootPath(), "../.."),
      encoding: "utf8",
    }).trim()
  } catch {
    return "unknown"
  }
}

function netObserver() {
  const rpcPaths = []
  const restPaths = []
  let bytes = 0
  const seen = new Set()
  const handler = (res) => {
    const url = res.url()
    if (!url.includes("supabase.co")) return
    const path = new URL(url).pathname
    const key = res.request().method() + path
    if (seen.has(key)) return
    seen.add(key)
    if (path.includes("/rpc/")) {
      const rpc = path.split("/rpc/")[1]?.replace(/\/$/, "")
      if (rpc) rpcPaths.push(rpc)
    } else if (path.includes("/rest/v1/")) {
      restPaths.push(path.replace("/rest/v1/", "").split("?")[0])
    }
    const len = Number(res.headers()["content-length"])
    if (Number.isFinite(len)) bytes += len
  }
  return { handler, snapshot: () => ({ rpc: [...rpcPaths], rest: [...restPaths], bytes }) }
}

const routes = [
  { path: "/dashboard", heading: "Dashboard", expectText: "6,769.73" },
  { path: "/calendar", heading: "Calendar" },
  { path: "/trades", heading: "Trades" },
  { path: `/trade/${mfTradeId}`, heading: null, expectText: "$250.5" },
  { path: "/scorecard", heading: "Scorecard" },
  {
    path: "/analytics/propfirm",
    heading: "Prop Firm Mode",
    mobileExpectText: "Prop Firm",
  },
  { path: "/prop-firm-expenses", heading: "Expense Tracker" },
  { path: "/withdrawals", heading: "Trading payouts" },
  { path: "/feed", heading: "Feed" },
  { path: `/profile/${wp000e.owners.primary_data}`, heading: null, expectRole: "main" },
  { path: "/explore", heading: "Explore" },
  { path: "/messages", heading: "Messages" },
  { path: "/community", heading: "Trade Rooms" },
  { path: "/notifications", heading: "Activity" },
  {
    path: "/vault",
    heading: null,
    expectText: "Saved trades, posts, clips, and achievements",
  },
  {
    path: "/settings",
    heading: "Settings",
    mobileExpectText: "Log Out",
  },
]

async function runViewport(vp) {
  const { data: signInData, error: signInError } = await authClient.auth.signInWithPassword({
    email: primary.email,
    password: primary.password,
  })
  if (signInError || !signInData.session) {
    return { ok: false, error: signInError?.message ?? "sign_in", viewport: vp.name }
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
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } })
  await context.addInitScript(
    ({ key, value }) => localStorage.setItem(key, value),
    { key: storageKey, value: JSON.stringify(persisted) }
  )
  const page = await context.newPage()
  const consoleErrors = []
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text().slice(0, 200))
  })

  const results = {}
  for (const route of routes) {
    const obs = netObserver()
    page.on("response", obs.handler)
    const t0 = performance.now()
    let renderOk = false
    let err = null
    try {
      await page.goto(`${baseUrl}${route.path}`, {
        waitUntil: "domcontentloaded",
        timeout: 120_000,
      })
      const mobile = vp.width < 500
      if (route.heading && !(mobile && route.mobileExpectText)) {
        await page.getByRole("heading", { name: route.heading }).first().waitFor({
          timeout: 60_000,
        })
      }
      const textNeedle = mobile && route.mobileExpectText ? route.mobileExpectText : route.expectText
      if (textNeedle) {
        await page.getByText(textNeedle, { exact: false }).first().waitFor({
          state: "attached",
          timeout: 60_000,
        })
      }
      renderOk = true
    } catch (e) {
      err = e instanceof Error ? e.message : String(e)
    }
    page.off("response", obs.handler)
    const net = obs.snapshot()
    results[route.path] = {
      render_ok: renderOk,
      primary_usable_ms: Math.round(performance.now() - t0),
      rpc_observed: net.rpc,
      rest_observed: net.rest.slice(0, 15),
      transferred_bytes_estimate: net.bytes,
      error: err,
    }
  }

  await browser.close()
  return { ok: Object.values(results).every((r) => r.render_ok), viewport: vp.name, routes: results, console_errors: [...new Set(consoleErrors)].slice(0, 20) }
}

const runs = []
for (const vp of viewports) {
  runs.push(await runViewport(vp))
}

const report = {
  package: "I2-008-browser",
  commit: commit(),
  flag_profile: flagProfile,
  fixture: "wp000e primary_pro",
  timestamp_utc: new Date().toISOString(),
  base_url: baseUrl,
  viewports: runs,
  ok: runs.every((r) => r.ok),
}

console.log(JSON.stringify(report, null, 2))
process.exit(report.ok ? 0 : 1)