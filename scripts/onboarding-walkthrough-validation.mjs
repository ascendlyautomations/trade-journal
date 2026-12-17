#!/usr/bin/env node
/**
 * Local staging walkthrough validation (no credential output).
 */
import { resolve, dirname } from "node:path"
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { chromium } from "playwright"
import { createClient } from "@supabase/supabase-js"
import { loadStagingDotEnv, stagingRootPath } from "../supabase/staging/scripts/lib/load-staging-env.mjs"

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT = resolve(__dirname, "../docs/validation-screenshots/onboarding-20261217")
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
const primary = cred.accounts.find((a) => a.role === "primary_pro")
if (!primary?.email || !primary?.password) {
  throw new Error("primary_pro fixture credentials missing")
}

const auth = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
const { data, error } = await auth.auth.signInWithPassword({
  email: primary.email,
  password: primary.password,
})
if (error || !data.session?.user?.id) {
  throw new Error(`signIn failed: ${error?.message ?? "no session"}`)
}
const userId = data.session.user.id
const storageKey = `sb-${ref}-auth-token`
const persisted = JSON.stringify({
  access_token: data.session.access_token,
  refresh_token: data.session.refresh_token,
  expires_at: data.session.expires_at,
  expires_in: data.session.expires_in,
  token_type: data.session.token_type,
  user: data.session.user,
})

async function shot(page, name) {
  const path = resolve(OUT, `${name}.png`)
  await page.screenshot({ path, fullPage: false })
  return path
}

async function installSession(context) {
  await context.addInitScript(
    ({ key, value }) => {
      localStorage.setItem(key, value)
      localStorage.setItem("tt.cookie.consent.v1", "all")
    },
    { key: storageKey, value: persisted }
  )
}

async function loginDashboard(_context, page) {
  await page.goto(`${base}/dashboard`, {
    waitUntil: "domcontentloaded",
    timeout: 120000,
  })
  await page.waitForFunction(
    () =>
      Boolean(
        document.querySelector('[data-tt-tour-target="dashboardAccountAndDates"]')
      ),
    { timeout: 180000 }
  )
}

function primeTourInvite(page, { dismissed }) {
  return page.evaluate(
    ({ uid, dismissed: isDismissed }) => {
      if (isDismissed) {
        localStorage.setItem(
          `tt.contextualTour.dismissed:${uid}`,
          JSON.stringify({ dashboard: 1 })
        )
        localStorage.removeItem(`tt.contextualTour.awaitingInvite:${uid}`)
      } else {
        localStorage.removeItem(`tt.contextualTour.dismissed:${uid}`)
        localStorage.setItem(`tt.contextualTour.awaitingInvite:${uid}`, "1")
      }
    },
    { uid: userId, dismissed }
  )
}

async function runTour(page, label, options = {}) {
  const { skipDrawerShot = false } = options
  await primeTourInvite(page, { dismissed: false })
  await page.reload({ waitUntil: "domcontentloaded" })
  await page.waitForFunction(
    () => {
      const el = document.querySelector('[data-tt-tour-target="dashboardAccountAndDates"]')
      if (!el) return false
      const r = el.getBoundingClientRect()
      return r.width > 1 && r.height > 1
    },
    { timeout: 180000 }
  )
  await page.waitForTimeout(2000)

  const invite = page.getByRole("button", { name: /start walkthrough/i })
  try {
    await invite.waitFor({ timeout: 45000 })
  } catch {
    await shot(page, `${label}-debug-no-invite`)
    throw new Error("Invite not visible after dashboard hydration")
  }
  await shot(page, `${label}-01-welcome-invite`)

  await invite.click()
  await page.waitForTimeout(1500)
  await shot(page, `${label}-02-dashboard-spotlight`)

  const stepTitles = [
    /accounts & timeframe/i,
    /dashboard analytics/i,
    /trading journal/i,
    /calendar/i,
    /getting started checklist/i,
    /social feed/i,
    /trade rooms/i,
    /settings & integrations/i,
    /you're all set/i,
  ]

  for (let i = 0; i < stepTitles.length; i++) {
    const title = stepTitles[i]
    await page
      .locator("#tt-contextual-tour-title")
      .filter({ hasText: title })
      .waitFor({ timeout: 60000 })
    if (i === 4) {
      await shot(page, `${label}-05-getting-started-spotlight`)
    }
    if (i === 5) await shot(page, `${label}-03-feed-spotlight`)
    const modalGs = page.getByRole("dialog", { name: /getting started progress/i })
    if (await modalGs.isVisible().catch(() => false)) {
      throw new Error("Blocking Getting Started modal appeared during tour")
    }
    if (i === stepTitles.length - 1) {
      await shot(page, `${label}-04-completion`)
      await page.getByRole("button", { name: /got it/i }).click()
      await page.waitForTimeout(800)
      continue
    }
    await page.getByRole("button", { name: /^next$/i }).click()
    await page.waitForTimeout(1200)
  }
}

async function captureGettingStartedDrawer(page, label) {
  const gsBtn = page.locator('[data-tt-tour-target="dashboardGettingStarted"]').first()
  await gsBtn.click()
  await page.waitForTimeout(800)
  await shot(page, `${label}-getting-started-drawer`)
  await page.keyboard.press("Escape")
}

const browser = await chromium.launch({ headless: true })
const report = { userId: userId.slice(0, 8), out: OUT }

const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } })
await installSession(desktop)
const dpage = await desktop.newPage()
await loginDashboard(desktop, dpage)
await runTour(dpage, "desktop-dark")
try {
  await captureGettingStartedDrawer(dpage, "desktop-dark")
} catch {
  /* wp000e primary may hide nav checklist when all tasks are complete */
}

const returning = await browser.newContext({ viewport: { width: 1440, height: 900 } })
await installSession(returning)
const rpage = await returning.newPage()
await loginDashboard(returning, rpage)
await primeTourInvite(rpage, { dismissed: true })
await rpage.reload({ waitUntil: "domcontentloaded" })
await rpage.waitForSelector('[data-tt-tour-target="dashboardAccountAndDates"]', {
  timeout: 120000,
})
await rpage.waitForTimeout(2000)
report.returningUserInviteVisible = await rpage
  .getByRole("button", { name: /start walkthrough/i })
  .isVisible()
  .catch(() => false)
await shot(rpage, "desktop-dark-returning-user-dashboard")

const light = await browser.newContext({ viewport: { width: 1440, height: 900 } })
await installSession(light)
await light.addInitScript(() => {
  document.documentElement.setAttribute("data-tt-appearance", "light")
})
const lpage = await light.newPage()
await loginDashboard(light, lpage)
await primeTourInvite(lpage, { dismissed: true })
await lpage.reload({ waitUntil: "domcontentloaded" })
await lpage.waitForSelector('[data-tt-tour-target="dashboardAccountAndDates"]', {
  timeout: 120000,
})
await shot(lpage, "desktop-light-dashboard")

const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } })
await installSession(mobile)
const mpage = await mobile.newPage()
await loginDashboard(mobile, mpage)
await runTour(mpage, "mobile-dark", { skipDrawerShot: true })

await browser.close()
writeFileSync(resolve(OUT, "report.json"), JSON.stringify(report, null, 2))
console.log(JSON.stringify({ ok: true, ...report }, null, 2))