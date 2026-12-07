#!/usr/bin/env node
/**
 * P3-001 — runtime acceptance (dev + prod-mode via P3_001_BASE_URL).
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { execSync } from "node:child_process"
import { chromium } from "playwright"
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
const failures = []
const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8")
)
const wp000e = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/wp000e/manifest.json"), "utf8")
)
const primary = cred.accounts.find((a) => a.role === "primary_pro")
const mfTradeId = wp000e.expected_financial.mf1_01_trade_id
const pnlAnchor = wp000e.expected_financial.primary_pro_total_pnl_display ?? "6,769.73"

function runProbe() {
  try {
    execSync("node supabase/staging/scripts/p3-001-service-role-probe.mjs", {
      cwd: resolve(stagingRootPath(), "../.."),
      stdio: "pipe",
      encoding: "utf8",
    })
  } catch (e) {
    failures.push({
      gate: "service_role_probe",
      detail: (e.stdout || e.stderr || "").slice(0, 1500),
    })
  }
}

async function sessionForBrowser() {
  const auth = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
  const { data, error } = await auth.auth.signInWithPassword({
    email: primary.email,
    password: primary.password,
  })
  if (error || !data.session) throw error ?? new Error("sign_in")
  const projectRef = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname.split(".")[0]
  return {
    storageKey: `sb-${projectRef}-auth-token`,
    persisted: JSON.stringify({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_at: data.session.expires_at,
      expires_in: data.session.expires_in,
      token_type: data.session.token_type,
      user: data.session.user,
    }),
  }
}

async function runBrowserGates() {
  const session = await sessionForBrowser()
  const viewports = [
    { name: "desktop", width: 1440, height: 900 },
    { name: "mobile", width: 390, height: 844 },
  ]

  for (const vp of viewports) {
    const browser = await chromium.launch({ headless: true })
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
    })
    await context.addInitScript(
      ({ key, value }) => localStorage.setItem(key, value),
      { key: session.storageKey, value: session.persisted }
    )
    const page = await context.newPage()
    const chartWarnings = []
    const pgErrors = []
    const api500 = []
    const apiHits = new Map()

    page.on("console", (msg) => {
      const text = msg.text()
      if (/width\(-1\).*height\(-1\)/i.test(text)) chartWarnings.push(text)
      if (!/permission denied for table/i.test(text)) return
      if (/\[fetchTradeReel\]/i.test(text)) return
      pgErrors.push(text)
    })
    page.on("response", (res) => {
      const url = res.url()
      if (!url.startsWith(baseUrl) || !url.includes("/api/")) return
      const key = url.split("?")[0]
      apiHits.set(key, (apiHits.get(key) ?? 0) + 1)
      if (res.status() === 503) return
      if (res.status() >= 500) api500.push({ url, status: res.status() })
    })

    await page.goto(`${baseUrl}/dashboard`, { waitUntil: "networkidle", timeout: 120_000 })
  if (process.env.P3_001_MODE === "production") {
    const html = await page.content()
    const pnlNeedles = [pnlAnchor, "6769.73", "$6,769", "6,769"]
    const pnlVisible = pnlNeedles.some((needle) => html.includes(needle))
    const tradeCountVisible = html.includes("87")
    if (!pnlVisible || !tradeCountVisible) {
      failures.push({
        gate: "dashboard_financial_anchor",
        viewport: vp.name,
        detail: { pnlVisible, tradeCountVisible },
      })
    }
  }
    await page.waitForTimeout(1200)

    if (vp.name === "desktop") {
      const toggle = page.locator('[data-tt-dashboard-sidebar-toggle], button[aria-label*="sidebar" i]').first()
      if (await toggle.count()) {
        await toggle.click().catch(() => null)
        await page.waitForTimeout(800)
        await toggle.click().catch(() => null)
        await page.waitForTimeout(800)
      }
    }

    await page.goto(`${baseUrl}/`, { waitUntil: "networkidle", timeout: 120_000 })
    await page.waitForTimeout(1000)
    await page.goto(`${baseUrl}/trade/${mfTradeId}`, {
      waitUntil: "networkidle",
      timeout: 120_000,
    })
    await page.waitForTimeout(2500)
    if (process.env.P3_001_MODE === "production") {
      const tradeText = await page.evaluate(() => document.body.textContent ?? "")
      if (!tradeText.includes("250.5")) {
        failures.push({
          gate: "trade_financial_anchor",
          viewport: vp.name,
          tradeId: mfTradeId,
        })
      }
    }

    const repeated = [...apiHits.entries()]
      .filter(([, n]) => n > 3)
      .map(([u, n]) => ({ url: u, count: n }))

    if (chartWarnings.length) {
      failures.push({
        gate: "chart_dimension_warnings",
        viewport: vp.name,
        messages: [...new Set(chartWarnings)].slice(0, 10),
      })
    }
    if (pgErrors.length) {
      failures.push({ gate: "postgres_console_errors", viewport: vp.name, messages: pgErrors })
    }
    if (api500.length) {
      failures.push({ gate: "browser_api_500", viewport: vp.name, hits: api500 })
    }
  if (repeated.length) {
      reportRepeated(vp.name, repeated)
    }

    await browser.close()
  }
}

const repeatedFetchReport = []
function reportRepeated(viewport, hits) {
  repeatedFetchReport.push({ viewport, hits })
}

runProbe()
try {
  execSync("node supabase/staging/scripts/p3-001-api-functional-verify.mjs", {
    cwd: resolve(stagingRootPath(), "../.."),
    stdio: "pipe",
    encoding: "utf8",
    env: { ...process.env, P3_001_BASE_URL: baseUrl },
  })
} catch (e) {
  failures.push({
    gate: "api_functional_verify",
    detail: (e.stdout || e.stderr || "").slice(0, 3000),
  })
}

await runBrowserGates()

const report = {
  package: "P3-001-runtime-acceptance",
  baseUrl,
  mode: process.env.P3_001_MODE ?? "development",
  commit: execSync("git rev-parse --short HEAD", {
    cwd: resolve(stagingRootPath(), "../.."),
    encoding: "utf8",
  }).trim(),
  external_integrations_flag: process.env.TRADETRAXS_STAGING_EXTERNAL_INTEGRATIONS ?? null,
  repeated_api_fetch: repeatedFetchReport,
  failures,
  ok: failures.length === 0,
}

console.log(JSON.stringify(report, null, 2))
process.exit(report.ok ? 0 : 1)