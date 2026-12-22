#!/usr/bin/env node
/**
 * Per-step walkthrough spotlight verification (desktop + mobile).
 */
import { resolve, dirname } from "node:path"
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { chromium } from "playwright"
import { createClient } from "@supabase/supabase-js"
import { loadStagingDotEnv, stagingRootPath } from "../supabase/staging/scripts/lib/load-staging-env.mjs"
import {
  WALKTHROUGH_STEP_COUNT,
  WALKTHROUGH_STEP_TITLE_PATTERNS,
} from "./lib/contextualTourWalkthroughExpectations.mjs"

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT = resolve(__dirname, "../docs/validation-screenshots/onboarding-v2-spotlight")
mkdirSync(OUT, { recursive: true })

const DESKTOP_STEP_TARGETS = [
  null,
  "dashboardGettingStarted",
  "desktopNavDashboard",
  "desktopNavTrades",
  "desktopNavScorecard",
  "desktopNavPsychologyAnalytics",
  "desktopNavFeed",
  "desktopNavProfile",
  "desktopNavMessages",
  "desktopNavTradeRooms",
  "desktopNavExpenseTracker",
  "desktopNavPsychologyCoach",
  "desktopNavCreate",
  "desktopNavSettings",
  "settingsAppearance",
  null,
  null,
]

const MOBILE_STEP_TARGETS = [
  null,
  "dashboardGettingStarted",
  "desktopNavDashboard",
  "desktopNavTrades",
  "desktopNavScorecard",
  "desktopNavPsychologyAnalytics",
  "mainTabFeed",
  "mainTabProfile",
  "mainTabMessages",
  "desktopNavTradeRooms",
  "desktopNavExpenseTracker",
  "desktopNavPsychologyCoach",
  "mainTabCreate",
  "desktopNavSettings",
  "settingsAppearance",
  null,
  null,
]

loadStagingDotEnv()
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const ref = new URL(url).hostname.split(".")[0]
if (ref !== "vasclfbyzwlhngbiwiaq") {
  throw new Error(`Expected staging ref vasclfbyzwlhngbiwiaq, got ${ref}`)
}

const base = process.env.ONBOARDING_VALIDATION_BASE_URL ?? "http://localhost:3000"
const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8")
)
const empty = cred.accounts.find((a) => a.role === "onboarding_empty")
if (!empty?.email || !empty?.password) {
  throw new Error("onboarding_empty fixture missing")
}

const auth = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
const { data, error } = await auth.auth.signInWithPassword({
  email: empty.email,
  password: empty.password,
})
if (error || !data.session?.user?.id) {
  throw new Error(`signIn failed: ${error?.message ?? "no session"}`)
}
const userId = data.session.user.id

const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!serviceKey?.trim()) {
  throw new Error("SUPABASE_SERVICE_ROLE_KEY required")
}
const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})
await admin.from("profiles").update({ onboarding_completed: true }).eq("id", userId)

const storageKey = `sb-${ref}-auth-token`
const persisted = JSON.stringify({
  access_token: data.session.access_token,
  refresh_token: data.session.refresh_token,
  expires_at: data.session.expires_at,
  expires_in: data.session.expires_in,
  token_type: data.session.token_type,
  user: data.session.user,
})

async function installSession(context) {
  await context.addInitScript(
    ({ key, value, uid }) => {
      localStorage.setItem(key, value)
      localStorage.setItem("tt.cookie.consent.v1", "all")
      localStorage.removeItem(`tt.contextualTour.awaitingInvite:${uid}`)
      localStorage.removeItem(`tt.contextualTour.dismissed:${uid}`)
    },
    { key: storageKey, value: persisted, uid: userId }
  )
}

function ringOverlapsTarget(ringRect, targetRect) {
  if (!ringRect || !targetRect) return false
  const ix = Math.max(
    0,
    Math.min(ringRect.x + ringRect.width, targetRect.x + targetRect.width) -
      Math.max(ringRect.x, targetRect.x)
  )
  const iy = Math.max(
    0,
    Math.min(ringRect.y + ringRect.height, targetRect.y + targetRect.height) -
      Math.max(ringRect.y, targetRect.y)
  )
  return ix * iy > 64
}

async function measureStep(page, targetId) {
  return page.evaluate((id) => {
    const ring = document.querySelector("[data-tt-contextual-tour-ring]")
    const target = id
      ? document.querySelector(`[data-tt-tour-target="${id}"]`)
      : null
    const card = document.querySelector("[data-tt-contextual-tour-card]")
    const ringRect = ring?.getBoundingClientRect()
    const targetRect = target?.getBoundingClientRect()
    const cardRect = card?.getBoundingClientRect()
    return {
      ring: ringRect
        ? { x: ringRect.x, y: ringRect.y, width: ringRect.width, height: ringRect.height }
        : null,
      target: targetRect
        ? { x: targetRect.x, y: targetRect.y, width: targetRect.width, height: targetRect.height }
        : null,
      cardCoversTarget:
        ringRect &&
        targetRect &&
        cardRect &&
        cardRect.left < targetRect.right &&
        cardRect.right > targetRect.left &&
        cardRect.top < targetRect.bottom &&
        cardRect.bottom > targetRect.top,
    }
  }, targetId)
}

async function waitForTargetVisible(page, targetId, timeout = 45000) {
  await page.waitForFunction(
    (id) => {
      const el = document.querySelector(`[data-tt-tour-target="${id}"]`)
      if (!el) return false
      const r = el.getBoundingClientRect()
      return r.width > 8 && r.height > 8 && r.bottom > 0 && r.top < window.innerHeight
    },
    targetId,
    { timeout }
  )
}

async function waitDashboardReady(page) {
  page.setDefaultTimeout(120000)
  await page.goto(`${base}/dashboard`, { waitUntil: "domcontentloaded", timeout: 120000 })
  if (page.url().includes("/onboarding")) {
    await page.goto(`${base}/dashboard`, { waitUntil: "domcontentloaded" })
  }
  await page.waitForFunction(
    () => {
      const el = document.querySelector('[data-tt-tour-target="desktopNavDashboard"]')
      if (!el) return false
      const r = el.getBoundingClientRect()
      return r.width > 2 && r.height > 2
    },
    { timeout: 180000 }
  )
}

async function runShellVerification(page, shell, targets, appearance) {
  const rows = []
  await waitDashboardReady(page)
  if (appearance) {
    await page.evaluate((mode) => {
      document.documentElement.setAttribute("data-tt-appearance", mode)
    }, appearance)
  }
  await page.goto(`${base}/help`, { waitUntil: "domcontentloaded", timeout: 120000 })
  await page.getByRole("button", { name: /replay app walkthrough/i }).click({
    timeout: 120000,
  })
  await page.waitForURL(/\/dashboard/, { timeout: 120000 })
  await page.waitForSelector("#tt-contextual-tour-title", { timeout: 120000 })
  await page.waitForTimeout(600)

  for (let i = 0; i < WALKTHROUGH_STEP_COUNT; i++) {
    await page
      .locator("#tt-contextual-tour-title")
      .filter({ hasText: WALKTHROUGH_STEP_TITLE_PATTERNS[i] })
      .waitFor({ timeout: 90000 })
    const targetId = targets[i]
    const narrationOnly =
      targetId == null ||
      (i === 1 && shell === "desktop") // GS may be narration-only when complete
    if (targetId && !narrationOnly) {
      await waitForTargetVisible(page, targetId).catch(() => {})
      for (let attempt = 0; attempt < 20; attempt++) {
        const m = await measureStep(page, targetId)
        if (m.ring && m.target && ringOverlapsTarget(m.ring, m.target)) break
        await page.waitForTimeout(250)
      }
    } else {
      await page.waitForTimeout(300)
    }
    const metrics = await measureStep(page, targetId)
    const ok =
      targetId == null || narrationOnly
        ? Boolean(await page.locator("#tt-contextual-tour-title").isVisible())
        : metrics.target &&
          metrics.ring &&
          ringOverlapsTarget(metrics.ring, metrics.target) &&
          !metrics.cardCoversTarget
    rows.push({ index: i, title: WALKTHROUGH_STEP_TITLE_PATTERNS[i]?.toString(), targetId, ok, metrics })
    await page.screenshot({
      path: resolve(OUT, `${shell}-${appearance ?? "og"}-step-${String(i).padStart(2, "0")}.png`),
      fullPage: false,
    })
    if (i >= WALKTHROUGH_STEP_COUNT - 1) break
    if (i === 15) {
      await page.getByRole("button", { name: /maybe later/i }).click()
    } else {
      await page.getByRole("button", { name: /^next$/i }).click()
    }
    await page.waitForTimeout(1000)
  }
  return rows
}

const report = { base, userIdPrefix: userId.slice(0, 8), shells: {} }
const browser = await chromium.launch({ headless: true })

{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await installSession(ctx)
  const page = await ctx.newPage()
  report.shells.desktop = await runShellVerification(page, "desktop", DESKTOP_STEP_TARGETS, "dark")
  await ctx.close()
}

{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  await installSession(ctx)
  const page = await ctx.newPage()
  report.shells.mobile = await runShellVerification(page, "mobile", MOBILE_STEP_TARGETS, "dark")
  await ctx.close()
}

await browser.close()

report.ok = Object.values(report.shells).every((rows) =>
  rows.every((r) => r.ok !== false)
)

writeFileSync(resolve(OUT, "report.json"), JSON.stringify(report, null, 2))
console.log(JSON.stringify({ ok: report.ok, OUT }, null, 2))
process.exit(report.ok ? 0 : 1)