#!/usr/bin/env node
/**
 * Settings audit captures — requires an authenticated session in the browser context.
 * Usage: BASE=http://localhost:3000 node scripts/settings-audit-screenshots.mjs
 * Optional: SETTINGS_AUDIT_STORAGE_STATE=/path/to/storage.json (Playwright storageState)
 */
import { mkdirSync } from "node:fs"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { chromium } from "playwright"

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT = resolve(__dirname, "../docs/validation-screenshots/settings-audit-20261217")
mkdirSync(OUT, { recursive: true })

const base = process.env.SETTINGS_AUDIT_BASE_URL ?? "http://localhost:3000"
const storageState = process.env.SETTINGS_AUDIT_STORAGE_STATE

const TABS = [
  "profile",
  "account",
  "privacy",
  "notifications",
  "appearance",
  "trading-accounts",
  "broker-integrations",
  "trading-analytics",
  "subscription",
  "affiliate",
  "vault",
  "story-archive",
  "support",
  "legal",
]

async function shot(page, name) {
  await page.screenshot({
    path: resolve(OUT, `${name}.png`),
    fullPage: true,
  })
}

const browser = await chromium.launch()
const context = await browser.newContext(
  storageState
    ? { storageState, viewport: { width: 1280, height: 900 } }
    : { viewport: { width: 1280, height: 900 } }
)
const page = await context.newPage()

await page.goto(`${base}/settings`, { waitUntil: "domcontentloaded", timeout: 120000 })
await page.waitForTimeout(2000)
await shot(page, "00-settings-default")

const onLogin = page.url().includes("/login")
if (onLogin) {
  console.warn("Not authenticated — captures show login redirect only.")
  await shot(page, "00-login-redirect")
} else {
  for (const tab of TABS) {
    await page.goto(`${base}/settings#${tab}`, {
      waitUntil: "domcontentloaded",
      timeout: 120000,
    })
    await page.waitForTimeout(1500)
    const dataAttr = await page.locator("[data-tt-settings-v2]").count()
    await shot(page, `desktop-${tab}`)
    if (dataAttr === 0) {
      console.warn(`tab ${tab}: settings shell not detected at ${page.url()}`)
    }
  }
}

const mobile = await browser.newContext(
  storageState
    ? { storageState, viewport: { width: 390, height: 844 } }
    : { viewport: { width: 390, height: 844 } }
)
const mpage = await mobile.newPage()
await mpage.goto(`${base}/settings`, { waitUntil: "domcontentloaded", timeout: 120000 })
await mpage.waitForTimeout(1500)
await shot(mpage, "mobile-settings-home")

await browser.close()
console.log(`Screenshots written to ${OUT}`)