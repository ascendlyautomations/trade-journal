#!/usr/bin/env node
/** P3-002 — capture Dashboard, Calendar, Feed, Messages screenshots (staging). */
import { readFileSync, mkdirSync } from "node:fs"
import { resolve } from "node:path"
import { chromium } from "playwright"
import { createClient } from "@supabase/supabase-js"
import { loadStagingDotEnv, stagingRootPath } from "./lib/load-staging-env.mjs"

loadStagingDotEnv()
const out = resolve(stagingRootPath(), "artifacts/p3-002-screenshots")
mkdirSync(out, { recursive: true })
const base = process.env.P3_002_BASE_URL ?? "http://127.0.0.1:3000"
const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8")
)
const primary = cred.accounts.find((a) => a.role === "primary_pro")
const auth = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)
const { data } = await auth.auth.signInWithPassword({
  email: primary.email,
  password: primary.password,
})
const ref = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname.split(".")[0]
const persisted = JSON.stringify({
  access_token: data.session.access_token,
  refresh_token: data.session.refresh_token,
  expires_at: data.session.expires_at,
  expires_in: data.session.expires_in,
  token_type: data.session.token_type,
  user: data.session.user,
})
const shots = [
  { name: "dashboard", path: "/dashboard" },
  { name: "calendar", path: "/calendar" },
  { name: "feed", path: "/feed" },
  { name: "messages", path: "/messages" },
]
const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
await context.addInitScript(
  ({ key, value }) => localStorage.setItem(key, value),
  { key: `sb-${ref}-auth-token`, value: persisted }
)
const page = await context.newPage()
for (const s of shots) {
  await page.goto(`${base}${s.path}`, { waitUntil: "networkidle", timeout: 120000 })
  await page.waitForTimeout(1500)
  await page.screenshot({ path: resolve(out, `${s.name}.png`), fullPage: false })
}
await browser.close()
console.log(JSON.stringify({ ok: true, out }, null, 2))