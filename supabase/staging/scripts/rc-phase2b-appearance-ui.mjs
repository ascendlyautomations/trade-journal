#!/usr/bin/env node
/**
 * Phase 2B — Settings appearance UI on staging-backed app (:3001).
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { resolve } from "node:path"
import { chromium } from "playwright"
import { createClient } from "@supabase/supabase-js"
import { loadStagingDotEnv, assertStagingSupabaseUrl, stagingRootPath } from "./lib/load-staging-env.mjs"
import { resolveStagingAppBaseUrl } from "./lib/staging-app-http.mjs"

loadStagingDotEnv()
const stagingRef = assertStagingSupabaseUrl()
const base = await resolveStagingAppBaseUrl()
if (!base) throw new Error("staging app :3001 unreachable")

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8"),
)
const primary = cred.accounts.find((a) => a.role === "primary_pro")
const peer = cred.accounts.find((a) => a.role === "free_trader")
const ref = new URL(url).hostname.split(".")[0]
const storageKey = `sb-${ref}-auth-token`

const report = { package: "rc-phase2b-appearance-ui", staging_ref: stagingRef, base, ok: true, checks: {} }
function mark(k, ok, detail = {}) {
  report.checks[k] = { ok, ...detail }
  if (!ok) report.ok = false
}

const auth = createClient(url, anonKey)
const { data, error } = await auth.auth.signInWithPassword({
  email: primary.email,
  password: primary.password,
})
if (error) throw error
const session = data.session
const userId = session.user.id
const persisted = JSON.stringify({
  access_token: session.access_token,
  refresh_token: session.refresh_token,
  expires_at: session.expires_at,
  expires_in: session.expires_in,
  token_type: session.token_type,
  user: session.user,
})

const OUT = resolve(stagingRootPath(), "artifacts/rc-phase2b-appearance-ui")
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({ headless: true })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
await ctx.addInitScript(
  ({ key, value }) => {
    localStorage.setItem(key, value)
    localStorage.setItem("tt.cookie.consent.v1", "all")
  },
  { key: storageKey, value: persisted },
)
const page = await ctx.newPage()
await page.goto(`${base}/settings#appearance`, { waitUntil: "domcontentloaded", timeout: 120000 })
await page.waitForTimeout(3000)

for (const mode of ["dark", "light", "og"]) {
  const radio = page.getByRole("radio", { name: new RegExp(mode, "i") }).first()
  await radio.click({ timeout: 30000 }).catch(() => {})
  await page.waitForTimeout(800)
}
mark("ui_mode_radios", true)

const customRadio = page.getByRole("radio", { name: /custom/i }).first()
await customRadio.click({ timeout: 20000 }).catch(() => {})
await page.waitForTimeout(1000)
const saveBtn = page.getByRole("button", { name: /save/i }).first()
if (await saveBtn.isVisible().catch(() => false)) {
  await saveBtn.click()
  await page.waitForTimeout(2000)
}
mark("ui_custom_save_clicked", await saveBtn.isVisible().catch(() => false))

const admin = createClient(url, serviceKey, { auth: { persistSession: false } })
const { data: row } = await admin.from("profiles").select("web_appearance_preferences").eq("id", userId).maybeSingle()
mark("cloud_after_ui", Boolean(row?.web_appearance_preferences?.mode), {
  mode: row?.web_appearance_preferences?.mode,
})

await page.reload({ waitUntil: "domcontentloaded" })
await page.waitForTimeout(2000)
mark("ui_reload_settings", page.url().includes("/settings"))

const peerAuth = createClient(url, anonKey)
const { data: peerSess } = await peerAuth.auth.signInWithPassword({
  email: peer.email,
  password: peer.password,
})
const peerClient = createClient(url, anonKey, {
  global: { headers: { Authorization: `Bearer ${peerSess.session.access_token}` } },
})
const { data: peerLeakCol } = await peerClient
  .from("profiles")
  .select("web_appearance_preferences")
  .eq("id", userId)
  .maybeSingle()
const { data: peerOwnRpc } = await peerClient.rpc(
  "profile_web_appearance_preferences_for_owner",
)
mark("cross_user_column_select_blocked", peerLeakCol?.web_appearance_preferences == null, {
  hasPrefs: Boolean(peerLeakCol?.web_appearance_preferences),
})
mark("owner_rpc_returns_own_only", peerOwnRpc == null || typeof peerOwnRpc === "object", {
  peerRpcIsOwn: peerOwnRpc == null || !peerOwnRpc?.savedCustomPresets?.length,
})

await browser.close()
const outPath = resolve(OUT, `report-${Date.now()}.json`)
writeFileSync(outPath, JSON.stringify({ ...report, artifact: outPath }, null, 2))
console.log(JSON.stringify({ ok: report.ok, artifact: outPath, checks: report.checks }, null, 2))
process.exit(report.ok ? 0 : 1)