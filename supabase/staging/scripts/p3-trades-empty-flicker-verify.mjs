#!/usr/bin/env node
/**
 * P3 — Trades empty-state flicker regression (local dev + staging Supabase).
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { execSync } from "node:child_process"
import { chromium } from "playwright"
import { createClient } from "@supabase/supabase-js"
import { loadStagingDotEnv, stagingRootPath } from "./lib/load-staging-env.mjs"

loadStagingDotEnv()

const root = resolve(stagingRootPath(), "../..")
for (const path of [
  resolve(root, ".env.local"),
  resolve(stagingRootPath(), ".env.local"),
]) {
  try {
    for (const line of readFileSync(path, "utf8").split("\n")) {
      if (!line || line.startsWith("#") || !line.includes("=")) continue
      const i = line.indexOf("=")
      const key = line.slice(0, i).trim()
      if (!process.env[key]) process.env[key] = line.slice(i + 1).trim()
    }
  } catch {
    /* skip */
  }
}

const baseUrl = process.env.P3_TRADES_FLICKER_BASE_URL ?? "http://127.0.0.1:3000"
const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8")
)
const primary = cred.accounts.find((a) => a.role === "primary_pro")

async function sessionForBrowser() {
  const auth = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
  const { data, error } = await auth.auth.signInWithPassword({
    email: primary.email,
    password: primary.password,
  })
  if (error || !data.session) throw error ?? new Error("sign_in")
  const projectRef = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname.split(".")[0]
  return {
    storageKey: `sb-${projectRef}-auth-token`,
    persisted: JSON.stringify({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_at: data.session.expires_at,
      expires_in: data.session.expires_in,
      token_type: data.session.token_type,
      user: data.session.user,
    }),
  }
}

function isListBootstrapV2(url) {
  return /rpc_v1_trades_list_bootstrap_v2|trades_list_bootstrap_v2/i.test(url)
}

async function pollSkeleton(page, ms) {
  const skeletonSamples = []
  const pollStart = Date.now()
  while (Date.now() - pollStart < ms) {
    const loadingTrades = await page
      .locator('[aria-label="Loading trades"]')
      .count()
    skeletonSamples.push(loadingTrades > 0 ? 1 : 0)
    await page.waitForTimeout(120)
  }
  const skeletonTransitions = skeletonSamples
    .slice(1)
    .reduce((n, v, i) => n + (v !== skeletonSamples[i] ? 1 : 0), 0)
  return { skeletonTransitions, skeletonOnSamples: skeletonSamples.filter(Boolean).length }
}

async function runViewport({ name, width, height }) {
  const session = await sessionForBrowser()
  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({
    viewport: { width, height },
  })
  await context.addInitScript(
    ({ key, value }) => localStorage.setItem(key, value),
    { key: session.storageKey, value: session.persisted }
  )
  const page = await context.newPage()
  let rpcTotal = 0

  page.on("response", (res) => {
    const url = res.url()
    if (!isListBootstrapV2(url)) return
    rpcTotal += 1
  })

  await page.goto(`${baseUrl}/trades`, { waitUntil: "networkidle", timeout: 120_000 })
  await page.waitForSelector("[data-tt-trades-v2]")
  await page.waitForTimeout(2000)

  const rpcAfterInitialLoad = rpcTotal
  const stabilityAfterLoad = await pollSkeleton(page, 3500)
  const rpcAfterSettle = rpcTotal

  const search = page.getByRole("searchbox", { name: /search trades/i })
  await search.fill("zzzttradetraxsnomatch999")
  await page.waitForTimeout(1500)
  const rpcAfterEmptySearch = rpcTotal

  const stabilityAfterEmpty = await pollSkeleton(page, 3500)
  const rpcAfterEmptySettle = rpcTotal

  await browser.close()

  return {
    viewport: name,
    rpc_after_initial_load: rpcAfterInitialLoad,
    rpc_during_initial_settle: rpcAfterSettle - rpcAfterInitialLoad,
    rpc_after_empty_search_trigger: rpcAfterEmptySearch - rpcAfterInitialLoad,
    rpc_during_empty_settle: rpcAfterEmptySettle - rpcAfterEmptySearch,
    skeleton_after_initial: stabilityAfterLoad,
    skeleton_after_empty: stabilityAfterEmpty,
    trades_shell_visible: true,
  }
}

const results = []
for (const vp of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
]) {
  results.push(await runViewport(vp))
}

const report = {
  package: "P3-trades-empty-flicker-verify",
  baseUrl,
  commit: execSync("git rev-parse --short HEAD", { cwd: root, encoding: "utf8" }).trim(),
  results,
  ok: results.every((r) => {
    const sk = r.skeleton_after_empty.skeletonTransitions
    const rpcBurst = r.rpc_during_empty_settle
    const rpcInitialBurst = r.rpc_during_initial_settle
    return (
      sk <= 2 &&
      r.skeleton_after_empty.skeletonOnSamples <= 3 &&
      rpcBurst <= 2 &&
      rpcInitialBurst <= 2 &&
      r.skeleton_after_initial.skeletonTransitions <= 2
    )
  }),
}

console.log(JSON.stringify(report, null, 2))
process.exit(report.ok ? 0 : 1)