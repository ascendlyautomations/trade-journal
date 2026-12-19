#!/usr/bin/env node
/**
 * Static UX captures for billing surfaces (no checkout / no auth required).
 * Usage: BASE=http://localhost:3000 node scripts/billing-ux-screenshots.mjs
 */
import { mkdirSync } from "node:fs"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { chromium } from "playwright"

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT = resolve(__dirname, "../docs/validation-screenshots/billing-20261217")
mkdirSync(OUT, { recursive: true })

const base = process.env.BILLING_SCREENSHOT_BASE_URL ?? "http://localhost:3000"

async function shot(page, name) {
  await page.screenshot({ path: resolve(OUT, `${name}.png`), fullPage: false })
}

const browser = await chromium.launch()
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.goto(`${base}/pricing`, { waitUntil: "domcontentloaded", timeout: 120000 })
  await page.waitForTimeout(1500)
  await shot(page, "pricing-desktop")
}
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await page.goto(`${base}/pricing`, { waitUntil: "domcontentloaded", timeout: 120000 })
  await page.waitForTimeout(1500)
  await shot(page, "pricing-mobile")
}
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.goto(`${base}/checkout/canceled`, { waitUntil: "domcontentloaded", timeout: 120000 })
  await page.waitForTimeout(800)
  await shot(page, "checkout-canceled-desktop")
}
await browser.close()
console.log(`Screenshots written to ${OUT}`)