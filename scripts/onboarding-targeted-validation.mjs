#!/usr/bin/env node
/**
 * Targeted staging validation: onboarding_empty + incomplete GS checklist.
 * Does not repeat full desktop primary_pro tour.
 */
import { resolve, dirname } from "node:path"
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { chromium } from "playwright"
import { createClient } from "@supabase/supabase-js"
import { loadStagingDotEnv, stagingRootPath } from "../supabase/staging/scripts/lib/load-staging-env.mjs"
import {
  advanceTourToStep,
  GETTING_STARTED_STEP_INDEX,
  WALKTHROUGH_SPOTLIGHT_CHECKS,
  WALKTHROUGH_STEP_TITLE_PATTERNS,
  waitTourSpotlightForTarget,
} from "./lib/contextualTourWalkthroughExpectations.mjs"

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT = resolve(__dirname, "../docs/validation-screenshots/onboarding-20261217-targeted")
mkdirSync(OUT, { recursive: true })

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
  throw new Error("onboarding_empty fixture credentials missing")
}

async function signInAs(account) {
  const auth = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  const { data, error } = await auth.auth.signInWithPassword({
    email: account.email,
    password: account.password,
  })
  if (error || !data.session?.user?.id) {
    throw new Error(`signIn failed: ${error?.message ?? "no session"}`)
  }
  return { userId: data.session.user.id, session: data.session }
}

const { userId, session } = await signInAs(empty)

// Staging-only: unlock dashboard/tour for wp000e onboarding_empty while keeping GS tasks incomplete.
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!serviceKey?.trim()) {
  throw new Error("SUPABASE_SERVICE_ROLE_KEY required for onboarding_empty profile gate")
}
const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})
const { error: profileGateErr } = await admin
  .from("profiles")
  .update({ onboarding_completed: true })
  .eq("id", userId)
if (profileGateErr) {
  throw new Error(`staging profile gate update failed: ${profileGateErr.message}`)
}
const storageKey = `sb-${ref}-auth-token`
const persisted = JSON.stringify({
  access_token: session.access_token,
  refresh_token: session.refresh_token,
  expires_at: session.expires_at,
  expires_in: session.expires_in,
  token_type: session.token_type,
  user: session.user,
})

const report = {
  stagingProjectRef: ref,
  persona: "onboarding_empty",
  userIdPrefix: userId.slice(0, 8),
  checks: {},
}

async function shot(page, name) {
  await page.screenshot({ path: resolve(OUT, `${name}.png`), fullPage: false })
}

async function installSession(context, tourPrime) {
  await context.addInitScript(
    ({ key, value, uid, prime }) => {
      localStorage.setItem(key, value)
      localStorage.setItem("tt.cookie.consent.v1", "all")
      if (prime === "invite") {
        localStorage.removeItem(`tt.contextualTour.dismissed:${uid}`)
        localStorage.setItem(`tt.contextualTour.awaitingInvite:${uid}`, "1")
      }
      if (prime === "dismissed") {
        localStorage.setItem(
          `tt.contextualTour.dismissed:${uid}`,
          JSON.stringify({ dashboard: 3 })
        )
        localStorage.removeItem(`tt.contextualTour.awaitingInvite:${uid}`)
      }
    },
    { key: storageKey, value: persisted, uid: userId, prime: tourPrime ?? null }
  )
}

async function waitDashboardReady(page) {
  await page.goto(`${base}/dashboard`, {
    waitUntil: "domcontentloaded",
    timeout: 120000,
  })
  if (page.url().includes("/onboarding")) {
    await page.goto(`${base}/dashboard`, { waitUntil: "domcontentloaded" })
  }
  await page.waitForFunction(
    () => {
      const selectors = [
        '[data-tt-tour-target="dashboardAccountAndDates"]',
        '[data-tt-tour-target="dashboardGettingStarted"]',
        '[data-testid="dailyCheckIn.card"]',
      ]
      for (const sel of selectors) {
        const el = document.querySelector(sel)
        if (!el) continue
        const r = el.getBoundingClientRect()
        if (r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < window.innerHeight) {
          return true
        }
      }
      return false
    },
    { timeout: 180000 }
  ).catch(async () => {
    await shot(page, "debug-dashboard-timeout")
    throw new Error(`dashboard not ready at ${page.url()}`)
  })
}

const browser = await chromium.launch({ headless: true })

// —— 1. Navbar + incomplete drawer ——
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await installSession(ctx, null)
  const page = await ctx.newPage()
  await waitDashboardReady(page)
  await page.waitForTimeout(2500)

  const navChip = page.getByRole("button", { name: /onboarding/i }).first()
  report.checks.navbarIndicatorVisible = await navChip.isVisible().catch(() => false)
  const navLabel = report.checks.navbarIndicatorVisible
    ? await navChip.getAttribute("aria-label")
    : null
  report.checks.navbarShowsFraction = Boolean(
    navLabel && /\d+\s+of\s+\d+/i.test(navLabel)
  )

  if (report.checks.navbarIndicatorVisible) {
    await navChip.click()
    await page.waitForTimeout(600)
    await shot(page, "desktop-empty-incomplete-checklist-drawer")
    const drawer = page.getByRole("dialog", { name: /onboarding checklist/i })
    report.checks.drawerOpen = await drawer.isVisible().catch(() => false)
    await page.keyboard.press("Escape")
  }

  await ctx.close()
}

// —— 2. Step 5 spotlight + drawer cannot overlap tour ——
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await installSession(ctx, "invite")
  const page = await ctx.newPage()
  await waitDashboardReady(page)
  await page.reload({ waitUntil: "domcontentloaded" })
  await waitDashboardReady(page)
  await page.getByRole("button", { name: /start walkthrough/i }).click()
  await page.waitForTimeout(1200)
  await advanceTourToStep(page, GETTING_STARTED_STEP_INDEX)
  for (let attempt = 0; attempt < 24; attempt++) {
    const lit = await page.evaluate(() => {
      const ring = document.querySelector("[data-tt-contextual-tour-ring]")
      const active = document.querySelector(
        '[data-tt-tour-spotlight-active][data-tt-tour-target="dashboardGettingStarted"]'
      )
      if (ring) {
        const r = ring.getBoundingClientRect()
        if (r.width > 4 && r.height > 4) return true
      }
      return Boolean(active)
    })
    if (lit) break
    await page.waitForTimeout(250)
  }

  report.checks.step5SpotlightRing = await page.evaluate(() => {
    const ring = document.querySelector("[data-tt-contextual-tour-ring]")
    const active = document.querySelector(
      '[data-tt-tour-spotlight-active][data-tt-tour-target="dashboardGettingStarted"]'
    )
    if (ring) {
      const r = ring.getBoundingClientRect()
      if (r.width > 4 && r.height > 4) return true
    }
    return Boolean(active)
  })
  await shot(page, "desktop-empty-step5-spotlight")

  report.checks.drawerOpenDuringTour = await page
    .getByRole("dialog", { name: /onboarding checklist/i })
    .isVisible()
    .catch(() => false)
  const navChip = page.getByRole("button", { name: /onboarding/i }).first()
  const scrimBlocksNavClick = await navChip
    .click({ timeout: 2000 })
    .then(() => false)
    .catch(() => true)
  report.checks.tourScrimBlocksDrawerOpen = scrimBlocksNavClick
  report.checks.drawerOpenDuringTour =
    report.checks.drawerOpenDuringTour ||
    (await page
      .getByRole("dialog", { name: /onboarding checklist/i })
      .isVisible()
      .catch(() => false))

  await page.getByRole("button", { name: /skip/i }).click()
  await page.waitForTimeout(800)
  await ctx.close()
}

// —— 3. Skip invite ——
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await installSession(ctx, "invite")
  const page = await ctx.newPage()
  await waitDashboardReady(page)
  await page.reload({ waitUntil: "domcontentloaded" })
  await waitDashboardReady(page)
  await page.getByRole("button", { name: /explore on my own/i }).click()
  await page.waitForTimeout(1000)
  report.checks.skipInviteDismissesTour =
    !(await page.getByRole("button", { name: /start walkthrough/i }).isVisible().catch(() => false)) &&
    !(await page.locator("#tt-contextual-tour-title").isVisible().catch(() => false))
  const dismissed = await page.evaluate(
    (uid) => localStorage.getItem(`tt.contextualTour.dismissed:${uid}`),
    userId
  )
  report.checks.skipPersistsDismissed = dismissed?.includes("dashboard") === true
  await ctx.close()
}

// —— 4. Replay from settings ——
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await installSession(ctx, "dismissed")
  const page = await ctx.newPage()
  await waitDashboardReady(page)
  await page.goto(`${base}/help`, { waitUntil: "domcontentloaded" })
  await page.waitForTimeout(1500)
  const replay = page.getByRole("button", { name: /replay app walkthrough/i })
  await replay.waitFor({ timeout: 30000 })
  await replay.click()
  await page.waitForTimeout(1500)
  report.checks.replayStartsTour = await page
    .locator("#tt-contextual-tour-title")
    .filter({ hasText: WALKTHROUGH_STEP_TITLE_PATTERNS[0] })
    .isVisible()
  await page.getByRole("button", { name: /skip/i }).click()
  await ctx.close()
}

// —— 5. Task completion toast + persistence (staging insert + client refresh) ——
{
  const today = new Date().toISOString().slice(0, 10)
  const { error: checkInErr } = await admin.from("trader_daily_check_ins").upsert(
    {
      user_id: userId,
      check_in_date: today,
      sleep_hours: 7,
      sleep_quality: 4,
      morning_rating: 4,
      stress_level: 3,
      energy_level: 4,
      focus_level: 4,
    },
    { onConflict: "user_id,check_in_date" }
  )
  if (checkInErr) {
    report.checks.dailyCheckInSeedError = checkInErr.message
  }

  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await installSession(ctx, "dismissed")
  const page = await ctx.newPage()
  await waitDashboardReady(page)
  const navChip = page.getByRole("button", { name: /onboarding/i }).first()
  await page.evaluate(() => {
    window.dispatchEvent(
      new CustomEvent("tradetraxs:getting-started-signals-refresh", {
        detail: { fromUserAction: true },
      })
    )
  })
  await page.waitForTimeout(2500)
  report.checks.taskCompletionToast = await page
    .getByText(/daily check-in/i)
    .first()
    .isVisible()
    .catch(() => false)
  report.checks.noBlockingProgressModal = !(await page
    .getByRole("dialog")
    .filter({ hasText: /getting started progress/i })
    .isVisible()
    .catch(() => false))
  await page.reload({ waitUntil: "domcontentloaded" })
  await page.waitForTimeout(2500)
  await navChip.click().catch(() => {})
  await page.waitForTimeout(400)
  const dailyDone = await page
    .getByText(/complete your first daily check-in/i)
    .locator("xpath=ancestor::li")
    .locator("text=☑")
    .isVisible()
    .catch(() => false)
  report.checks.progressPersistsAfterRefresh = dailyDone
  await shot(page, "desktop-empty-progress-after-checkin")
  await ctx.close()
}

// —— 6. Deferred acknowledgments during active tour ——
{
  await admin.from("trader_daily_check_ins").delete().eq("user_id", userId)
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await installSession(ctx, "invite")
  const page = await ctx.newPage()
  await waitDashboardReady(page)
  await page.reload({ waitUntil: "domcontentloaded" })
  await waitDashboardReady(page)
  await page.getByRole("button", { name: /start walkthrough/i }).click()
  await advanceTourToStep(page, 1)

  const today = new Date().toISOString().slice(0, 10)
  await admin.from("trader_daily_check_ins").upsert(
    {
      user_id: userId,
      check_in_date: today,
      sleep_hours: 6,
      sleep_quality: 3,
      morning_rating: 3,
      stress_level: 3,
      energy_level: 3,
      focus_level: 3,
    },
    { onConflict: "user_id,check_in_date" }
  )
  await page.evaluate(() => {
    window.dispatchEvent(
      new CustomEvent("tradetraxs:getting-started-signals-refresh", {
        detail: { fromUserAction: true },
      })
    )
  })
  await page.waitForTimeout(2000)
  report.checks.noBlockingModalMidTour = !(await page
    .getByRole("dialog")
    .filter({ hasText: /getting started progress/i })
    .isVisible()
    .catch(() => false))
  report.checks.deferredToastMidTour = await page
    .getByText(/daily check-in/i)
    .first()
    .isVisible()
    .catch(() => false)

  await page.getByRole("button", { name: /skip/i }).click()
  await page.waitForTimeout(800)
  await ctx.close()
}

// —— 7. Mobile walkthrough 390 dark + light ——
async function runMobileTour(ctx, page, label) {
  await page.goto(`${base}/dashboard`, { waitUntil: "domcontentloaded" })
  await waitDashboardReady(page)
  await page.reload({ waitUntil: "domcontentloaded" })
  await waitDashboardReady(page)
  await page.getByRole("button", { name: /start walkthrough/i }).click({ timeout: 45000 })
  await shot(page, `${label}-welcome`)
  await advanceTourToStep(page, GETTING_STARTED_STEP_INDEX)
  await shot(page, `${label}-step5`)
  await page.getByRole("button", { name: /skip/i }).click()
}

{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  await installSession(ctx, "invite")
  const page = await ctx.newPage()
  try {
    await runMobileTour(ctx, page, "mobile-dark")
    report.checks.mobileDarkWalkthrough = true
  } catch (e) {
    report.checks.mobileDarkWalkthrough = false
    report.checks.mobileDarkError = String(e.message)
    await shot(page, "mobile-dark-error")
  }
  await ctx.close()
}

{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  await installSession(ctx, "invite")
  await ctx.addInitScript(() => {
    document.documentElement.setAttribute("data-tt-appearance", "light")
  })
  const page = await ctx.newPage()
  try {
    await runMobileTour(ctx, page, "mobile-light")
    report.checks.mobileLightWalkthrough = true
  } catch (e) {
    report.checks.mobileLightWalkthrough = false
    report.checks.mobileLightError = String(e.message)
    await shot(page, "mobile-light-error")
  }
  await ctx.close()
}

// —— Desktop spotlight geometry (catalog v2) ——
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await installSession(ctx, "invite")
  const page = await ctx.newPage()
  await waitDashboardReady(page)
  await page.reload({ waitUntil: "domcontentloaded" })
  await waitDashboardReady(page)
  await page.getByRole("button", { name: /start walkthrough/i }).click()
  report.checks.desktopSpotlightByStep = []
  for (const check of WALKTHROUGH_SPOTLIGHT_CHECKS) {
    await advanceTourToStep(page, check.index)
    try {
      await waitTourSpotlightForTarget(page, check.target, {
        minWidth: check.minWidth,
        minHeight: check.minHeight,
      })
      const geom = await page.evaluate((id) => {
        const ring = document.querySelector("[data-tt-contextual-tour-ring]")
        const target = document.querySelector(`[data-tt-tour-target="${id}"]`)
        const ringRect = ring?.getBoundingClientRect()
        const targetRect = target?.getBoundingClientRect()
        return {
          ringW: ringRect?.width ?? 0,
          ringH: ringRect?.height ?? 0,
          targetW: targetRect?.width ?? 0,
          targetH: targetRect?.height ?? 0,
        }
      }, check.target)
      report.checks.desktopSpotlightByStep.push({
        index: check.index,
        target: check.target,
        ok: geom.ringW >= check.minWidth && geom.ringH >= check.minHeight,
        geom,
      })
    } catch (e) {
      report.checks.desktopSpotlightByStep.push({
        index: check.index,
        target: check.target,
        ok: false,
        error: String(e.message),
      })
    }
  }
  await shot(page, "desktop-v2-spotlight-sample")
  await page.getByRole("button", { name: /skip/i }).click()
  await ctx.close()
}

await browser.close()

const requiredBools = [
  "navbarIndicatorVisible",
  "drawerOpen",
  "step5SpotlightRing",
  "skipInviteDismissesTour",
  "replayStartsTour",
  "noBlockingProgressModal",
  "noBlockingModalMidTour",
  "deferredToastMidTour",
  "mobileDarkWalkthrough",
  "mobileLightWalkthrough",
  "tourScrimBlocksDrawerOpen",
]
report.ok =
  requiredBools.every((k) => report.checks[k] === true) &&
  report.checks.drawerOpenDuringTour === false

writeFileSync(resolve(OUT, "report.json"), JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
process.exit(report.ok ? 0 : 1)