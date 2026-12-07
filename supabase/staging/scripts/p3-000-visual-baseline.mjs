#!/usr/bin/env node
/**
 * P3-000 — authenticated visual baseline screenshots (sanitized paths only).
 * Prereq: Phase 3 flag build, HOSTNAME=127.0.0.1 PORT=3010 npm run start, Playwright chromium.
 */
import { mkdirSync, readFileSync } from "node:fs"
import { resolve, join } from "node:path"
import { chromium } from "playwright"
import { createClient } from "@supabase/supabase-js"
import { loadStagingDotEnv, stagingRootPath } from "./lib/load-staging-env.mjs"

loadStagingDotEnv()

const baseUrl = process.env.P3_000_BASE_URL ?? "http://127.0.0.1:3010"
const outRoot = resolve(
  stagingRootPath(),
  "../../docs/web-modernization/visual-baseline/p3-000"
)

const wp000e = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/wp000e/manifest.json"), "utf8")
)
const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8")
)
const primary = cred.accounts.find((a) => a.role === "primary_pro")
const profileId = wp000e.owners.primary_data
const mfTradeId = wp000e.expected_financial.mf1_01_trade_id

const authClient = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)

const VIEWPORTS = [
  { id: "desktop-1440", width: 1440, height: 900 },
  { id: "desktop-1920", width: 1920, height: 1080 },
  { id: "tablet-1024", width: 1024, height: 768 },
  { id: "mobile-390", width: 390, height: 844 },
  { id: "mobile-360", width: 360, height: 800 },
]

const APPEARANCES = ["light", "dark", "og"]

/** @type {{ id: string, path: string, heading?: string, expectText?: string }[]} */
const ROUTES = [
  { id: "dashboard", path: "/dashboard", heading: "Dashboard" },
  { id: "trades", path: "/trades", heading: "Trades" },
  { id: "calendar", path: "/calendar", heading: "Calendar" },
  { id: "trade-detail", path: `/trade/${mfTradeId}`, expectText: "$250.5" },
  { id: "scorecard", path: "/scorecard", heading: "Scorecard" },
  { id: "psychology", path: "/psychology/analytics", expectText: "Psychology" },
  { id: "propfirm", path: "/analytics/propfirm", heading: "Prop Firm Mode" },
  { id: "expenses", path: "/prop-firm-expenses", heading: "Expense Tracker" },
  { id: "withdrawals", path: "/withdrawals", heading: "Trading payouts" },
  { id: "feed", path: "/feed", heading: "Feed" },
  { id: "explore", path: "/explore", heading: "Explore" },
  { id: "leaderboard", path: "/leaderboard", expectText: "Leaderboard" },
  { id: "profile", path: `/profile/${profileId}`, expectText: "Trades" },
  { id: "messages", path: "/messages", heading: "Messages" },
  { id: "community", path: "/community", heading: "Trade Rooms" },
  { id: "notifications", path: "/notifications", heading: "Activity" },
  { id: "vault", path: "/vault", expectText: "Saved trades" },
  { id: "settings", path: "/settings", heading: "Settings" },
  {
    id: "backtest",
    path: "/backtest",
    aria: { role: "tablist", name: "Backtest Lab sections" },
  },
  { id: "analyst", path: "/analyst", expectText: "Analyst" },
  { id: "achievements", path: "/achievements", heading: "Achievements" },
]

function slug(parts) {
  return parts.filter(Boolean).join("__")
}

async function signIn() {
  const { data, error } = await authClient.auth.signInWithPassword({
    email: primary.email,
    password: primary.password,
  })
  if (error || !data.session) throw new Error(error?.message ?? "sign_in")
  const projectRef = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname.split(".")[0]
  return {
    storageKey: `sb-${projectRef}-auth-token`,
    persisted: {
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_at: data.session.expires_at,
      expires_in: data.session.expires_in,
      token_type: data.session.token_type,
      user: data.session.user,
    },
  }
}

async function waitReady(page, route) {
  await page.goto(`${baseUrl}${route.path}`, {
    waitUntil: "domcontentloaded",
    timeout: 120_000,
  })
  await page.waitForTimeout(400)
  if (route.heading) {
    await page
      .getByRole("heading", { name: route.heading })
      .first()
      .waitFor({ state: "attached", timeout: 90_000 })
  }
  if (route.expectText) {
    await page
      .getByText(route.expectText, { exact: false })
      .first()
      .waitFor({ state: "attached", timeout: 90_000 })
  }
  if (route.aria) {
    await page
      .getByRole(route.aria.role, { name: route.aria.name })
      .first()
      .waitFor({ state: "attached", timeout: 90_000 })
  }
  await page.waitForTimeout(600)
}

/**
 * Capture plan: full appearance × sidebar on 1440 for core shell routes;
 *其他 routes dark/expanded 1440 + mobile dark 390.
 */
function shouldCapture(routeId, vpId, appearance, sidebar) {
  const core = ["dashboard", "trades", "feed", "messages", "settings"]
  if (vpId === "desktop-1440" && core.includes(routeId)) {
    return true
  }
  if (vpId === "desktop-1440" && appearance === "dark" && sidebar === "expanded") {
    return true
  }
  if (vpId === "mobile-390" && appearance === "dark" && sidebar === "na") {
    return ["dashboard", "trades", "feed", "messages", "settings", "calendar", "community"].includes(
      routeId
    )
  }
  if (vpId === "tablet-1024" && appearance === "dark" && sidebar === "expanded") {
    return ["dashboard", "feed", "messages"].includes(routeId)
  }
  if (vpId === "desktop-1920" && appearance === "dark" && sidebar === "expanded") {
    return routeId === "dashboard"
  }
  if (vpId === "mobile-360" && appearance === "dark" && sidebar === "na") {
    return routeId === "dashboard"
  }
  return false
}

const auth = await signIn()
mkdirSync(outRoot, { recursive: true })

const manifest = []
const browser = await chromium.launch({ headless: true })

for (const route of ROUTES) {
  for (const vp of VIEWPORTS) {
    const sidebars = vp.width >= 768 ? ["expanded", "collapsed"] : ["na"]
    for (const appearance of APPEARANCES) {
      for (const sidebar of sidebars) {
        if (!shouldCapture(route.id, vp.id, appearance, sidebar)) continue

        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
        })
        await context.addInitScript(
          ({ key, value, appearance, collapsed }) => {
            localStorage.setItem(key, value)
            localStorage.setItem("tt-web-appearance", appearance)
            if (collapsed != null) {
              localStorage.setItem("tt-desktop-sidebar-collapsed", collapsed ? "1" : "0")
            }
            document.documentElement.setAttribute("data-tt-appearance", appearance)
          },
          {
            key: auth.storageKey,
            value: JSON.stringify(auth.persisted),
            appearance,
            collapsed: sidebar === "collapsed" ? true : sidebar === "expanded" ? false : null,
          }
        )
        const page = await context.newPage()
        let ok = true
        let err = null
        try {
          await waitReady(page, route)
          const file = `${slug([route.id, vp.id, appearance, sidebar !== "na" ? sidebar : null])}.png`
          const dest = join(outRoot, file)
          await page.screenshot({ path: dest, fullPage: false })
          manifest.push({
            route: route.id,
            path: route.path,
            viewport: vp.id,
            appearance,
            sidebar,
            file: `visual-baseline/p3-000/${file}`,
            ok: true,
          })
        } catch (e) {
          ok = false
          err = e instanceof Error ? e.message : String(e)
          manifest.push({
            route: route.id,
            path: route.path,
            viewport: vp.id,
            appearance,
            sidebar,
            ok: false,
            error: err,
          })
        }
        await context.close()
        if (!ok) {
          console.warn("capture_fail", route.id, vp.id, appearance, sidebar, err)
        }
      }
    }
  }
}

await browser.close()

const index = {
  package: "P3-000-visual-baseline",
  timestamp_utc: new Date().toISOString(),
  base_url: baseUrl,
  fixture: "wp000e primary_pro",
  captures: manifest,
  ok_count: manifest.filter((m) => m.ok).length,
  fail_count: manifest.filter((m) => !m.ok).length,
}
const indexPath = join(outRoot, "manifest.json")
import { writeFileSync } from "node:fs"
writeFileSync(indexPath, JSON.stringify(index, null, 2))
console.log(JSON.stringify({ ok: index.fail_count === 0, ...index }, null, 2))
process.exit(index.fail_count === 0 ? 0 : 1)