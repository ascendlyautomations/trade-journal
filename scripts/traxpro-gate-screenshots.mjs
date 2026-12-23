#!/usr/bin/env node
/**
 * Focused TraxPro lock / banner / modal screenshots (free fixture, 2 appearances).
 */
import { resolve, dirname } from "node:path"
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { chromium } from "playwright"
import { createClient } from "@supabase/supabase-js"
import { loadStagingDotEnv, stagingRootPath } from "../supabase/staging/scripts/lib/load-staging-env.mjs"

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT = resolve(__dirname, "../docs/validation-screenshots/traxpro-gates-v2")
mkdirSync(OUT, { recursive: true })

loadStagingDotEnv()
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const ref = new URL(url).hostname.split(".")[0]
const base = process.env.ONBOARDING_VALIDATION_BASE_URL ?? "http://localhost:3000"
const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8")
)
const free = cred.accounts.find((a) => a.role === "free_trader")
if (!free?.email || !free?.password) throw new Error("free_trader fixture missing")

const auth = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
const { data, error } = await auth.auth.signInWithPassword({
  email: free.email,
  password: free.password,
})
if (error || !data.session?.user?.id) throw new Error(`signIn failed: ${error?.message}`)

const storageKey = `sb-${ref}-auth-token`
const persisted = JSON.stringify({
  access_token: data.session.access_token,
  refresh_token: data.session.refresh_token,
  expires_at: data.session.expires_at,
  expires_in: data.session.expires_in,
  token_type: data.session.token_type,
  user: data.session.user,
})

async function install(context, appearance) {
  await context.addInitScript(
    ({ key, value, appearance: mode }) => {
      localStorage.setItem(key, value)
      localStorage.setItem("tt.cookie.consent.v1", "all")
      if (mode) document.documentElement.setAttribute("data-tt-appearance", mode)
    },
    { key: storageKey, value: persisted, appearance }
  )
}

async function shot(page, name) {
  await page.screenshot({ path: resolve(OUT, `${name}.png`), fullPage: false })
}

const browser = await chromium.launch({ headless: true })
const appearances = ["og", "light"]

for (const appearance of appearances) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await install(ctx, appearance)
  const page = await ctx.newPage()

  await page.goto(`${base}/dashboard`, { waitUntil: "domcontentloaded", timeout: 120000 })
  await page.waitForTimeout(2000)
  await shot(page, `${appearance}-dashboard-performance-area`)

  await page.goto(`${base}/analyst`, { waitUntil: "domcontentloaded" })
  await page.waitForTimeout(1500)
  await shot(page, `${appearance}-analyst-lock`)

  await page.goto(`${base}/psychology/coach`, { waitUntil: "domcontentloaded" })
  await page.waitForTimeout(1500)
  await shot(page, `${appearance}-psychology-coach-lock`)

  await page.goto(`${base}/analytics/propfirm`, { waitUntil: "domcontentloaded" })
  await page.waitForTimeout(1500)
  await shot(page, `${appearance}-propfirm-lock`)

  await page.goto(`${base}/scorecard`, { waitUntil: "domcontentloaded" })
  await page.waitForTimeout(2000)
  await shot(page, `${appearance}-scorecard-locks`)

  await page.goto(`${base}/prop-firm-expenses`, { waitUntil: "domcontentloaded" })
  await page.waitForTimeout(1500)
  const previewBtn = page.getByRole("button", { name: /preview with sample data/i })
  if (await previewBtn.isVisible().catch(() => false)) {
    await previewBtn.click()
    await page.waitForTimeout(2000)
    await shot(page, `${appearance}-expense-preview-banner`)
  }

  await page.goto(`${base}/dashboard`, { waitUntil: "domcontentloaded" })
  await page.waitForTimeout(1000)
  const upgrade = page.getByTestId("dashboard.premiumPreview.upgrade").or(
    page.getByRole("button", { name: /upgrade to traxpro/i }).first()
  )
  if (await upgrade.isVisible().catch(() => false)) {
    await upgrade.click()
    await page.waitForTimeout(800)
    await shot(page, `${appearance}-upgrade-modal`)
  }

  await ctx.close()
}

await browser.close()
writeFileSync(resolve(OUT, "manifest.json"), JSON.stringify({ out: OUT, appearances }, null, 2))
console.log(`Screenshots written to ${OUT}`)