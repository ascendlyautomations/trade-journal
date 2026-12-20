#!/usr/bin/env node
/**
 * Phase 2B — signed-in route smoke (desktop + mobile widths).
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { resolve } from "node:path"
import { chromium } from "playwright"
import { createClient } from "@supabase/supabase-js"
import { loadStagingDotEnv, assertStagingSupabaseUrl, stagingRootPath } from "./lib/load-staging-env.mjs"
import { resolveStagingAppBaseUrl } from "./lib/staging-app-http.mjs"

loadStagingDotEnv()
assertStagingSupabaseUrl()
const base = await resolveStagingAppBaseUrl()
if (!base) throw new Error("staging app unreachable")

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8"),
)
const primary = cred.accounts.find((a) => a.role === "primary_pro")
const ref = new URL(url).hostname.split(".")[0]
const storageKey = `sb-${ref}-auth-token`

const { data, error } = await createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY).auth.signInWithPassword({
  email: primary.email,
  password: primary.password,
})
if (error) throw error
const persisted = JSON.stringify({
  access_token: data.session.access_token,
  refresh_token: data.session.refresh_token,
  expires_at: data.session.expires_at,
  expires_in: data.session.expires_in,
  token_type: data.session.token_type,
  user: data.session.user,
})

const ROUTES = [
  { id: "dashboard", path: "/dashboard" },
  { id: "trades", path: "/trades" },
  { id: "calendar", path: "/calendar" },
  { id: "scorecard", path: "/scorecard" },
  { id: "feed", path: "/feed" },
  { id: "profile", path: `/profile/${primary.username ?? primary.user_id ?? "me"}` },
  { id: "messages", path: "/messages" },
  { id: "explore", path: "/explore" },
  { id: "analyst", path: "/analyst" },
  { id: "psychology_coach", path: "/psychology/coach" },
  { id: "psychology_analytics", path: "/psychology/analytics" },
  { id: "settings", path: "/settings" },
  { id: "settings_billing", path: "/settings#subscription" },
  { id: "vault", path: "/vault" },
]

const viewports = [
  { id: "desktop_1440", width: 1440, height: 900 },
  { id: "mobile_390", width: 390, height: 844 },
  { id: "breakpoint_1023", width: 1023, height: 800 },
]

const report = { package: "rc-phase2b-app-smoke", base, ok: true, routes: {} }

async function checkRoute(page, route, vp) {
  const key = `${route.id}@${vp.id}`
  const errors = []
  const res = await page.goto(`${base}${route.path}`, {
    waitUntil: "domcontentloaded",
    timeout: 120000,
  })
  const status = res?.status() ?? 0
  const hashRoute = route.path.includes("#")
  if (!hashRoute && (!res || status >= 500)) errors.push(`http_${status || "unknown"}`)
  if (!hashRoute && status === 404) errors.push("http_404")
  const urlNow = page.url()
  if (urlNow.includes("/login")) errors.push("redirect_login")
  const bodyText = await page.locator("body").innerText().catch(() => "")
  if (/application error|internal server error/i.test(bodyText)) errors.push("runtime_error_banner")
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2)
  report.routes[key] = { ok: errors.length === 0, errors, url: urlNow, overflow }
  if (errors.length) report.ok = false
}

const browser = await chromium.launch({ headless: true })
for (const vp of viewports) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } })
  await ctx.addInitScript(
    ({ key, value }) => {
      localStorage.setItem(key, value)
      localStorage.setItem("tt.cookie.consent.v1", "all")
      document.documentElement.setAttribute("data-tt-appearance", "dark")
    },
    { key: storageKey, value: persisted },
  )
  const page = await ctx.newPage()
  for (const route of ROUTES) {
    await checkRoute(page, route, vp)
  }
  await ctx.close()
}
await browser.close()

const outDir = resolve(stagingRootPath(), "artifacts")
mkdirSync(outDir, { recursive: true })
const outPath = resolve(outDir, `rc-phase2b-smoke-${Date.now()}.json`)
writeFileSync(outPath, JSON.stringify({ ...report, artifact: outPath }, null, 2))
console.log(JSON.stringify({ ok: report.ok, artifact: outPath, failed: Object.entries(report.routes).filter(([, v]) => !v.ok) }, null, 2))
process.exit(report.ok ? 0 : 1)