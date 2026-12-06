#!/usr/bin/env node
import { readFileSync } from "node:fs"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { execSync } from "node:child_process"
import { createClient } from "@supabase/supabase-js"
import { assertWp000eEnv } from "../fixtures/wp000e/guard.mjs"
import { loadStagingDotEnv, stagingRootPath } from "./lib/load-staging-env.mjs"

const stagingRoot = stagingRootPath()

loadStagingDotEnv()

try {
await runVerify()
} catch (err) {
  const message =
    err instanceof Error && err.message
      ? err.message
      : JSON.stringify(err, Object.getOwnPropertyNames(err ?? {}))
  console.error(JSON.stringify({ ok: false, error: message }, null, 2))
  process.exit(1)
}

async function runVerify() {
const cred = JSON.parse(
  readFileSync(resolve(stagingRoot, "fixtures/.credentials.local.json"), "utf8")
)
process.env.TRADETRAXS_ENV = "staging"
assertWp000eEnv()

const primary = cred.accounts.find((a) => a.role === "primary_pro")
const free = cred.accounts.find((a) => a.role === "free_trader")
const empty = cred.accounts.find((a) => a.role === "onboarding_empty")

const anon = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)

const { data: signIn, error: signInError } = await anon.auth.signInWithPassword({
  email: primary.email,
  password: primary.password,
})

const authOk = !signInError && signIn.session?.access_token
const sessionRef = process.env.NEXT_PUBLIC_SUPABASE_URL

let tradesCount = 0
let profileOk = false
if (signIn.session) {
  const userClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
  const { error: sessionError } = await userClient.auth.setSession({
    access_token: signIn.session.access_token,
    refresh_token: signIn.session.refresh_token,
  })
  if (sessionError) {
    throw new Error(`primary setSession: ${sessionError.message || sessionError.name}`)
  }

  const { data: profile } = await userClient
    .from("profiles")
    .select("id,is_pro,subscription_status,onboarding_completed")
    .eq("id", signIn.user.id)
    .single()
  profileOk =
    profile?.subscription_status === "active" ||
    profile?.is_pro === true
  const { count, error: tradesError } = await userClient
    .from("trades")
    .select("id", { count: "exact", head: true })
  if (tradesError) {
    throw new Error(
      `primary trades count: ${tradesError.message || tradesError.code || JSON.stringify(tradesError)}`
    )
  }
  tradesCount = count ?? 0
}

const freeClient = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)
const { error: freeSignInError } = await freeClient.auth.signInWithPassword({
  email: free.email,
  password: free.password,
})
if (freeSignInError) {
  throw new Error(`free_trader sign-in: ${freeSignInError.message}`)
}
const { data: privateTrade } = await freeClient
  .from("trades")
  .select("id")
  .eq("user_id", primary.user_id)
  .eq("is_public", false)
  .limit(1)
const rlsBlocked = !privateTrade?.length

const emptyClient = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)
const { data: emptySignIn, error: emptySignInError } =
  await emptyClient.auth.signInWithPassword({
    email: empty.email,
    password: empty.password,
  })
if (emptySignInError) throw emptySignInError
await emptyClient.auth.setSession({
  access_token: emptySignIn.session.access_token,
  refresh_token: emptySignIn.session.refresh_token,
})
const { count: emptyTrades, error: emptyTradesError } = await emptyClient
  .from("trades")
  .select("id", { count: "exact", head: true })
  .eq("user_id", empty.user_id)
if (emptyTradesError) throw emptyTradesError

const dbUrl = process.env.TRADETRAXS_STAGING_DATABASE_URL
const financial = JSON.parse(
  execSync(
    `psql "${dbUrl}" -X -t -A -v ON_ERROR_STOP=1 -c "SELECT json_build_object(
      'total_pnl', (SELECT round(sum(pnl)::numeric,2) FROM public.trades WHERE import_fingerprint LIKE 'wp000e:v1:%'),
      'trade_count', (SELECT count(*) FROM public.trades WHERE import_fingerprint LIKE 'wp000e:v1:%')
    );"`,
    { encoding: "utf8" }
  ).trim()
)

const manifest = JSON.parse(
  readFileSync(resolve(stagingRoot, "fixtures/wp000e/manifest.json"), "utf8")
)
const mfOk =
  Number(financial.trade_count) === manifest.expected_financial.trade_count &&
  Number(financial.total_pnl) === manifest.expected_financial.total_pnl

const report = {
  ok:
    authOk &&
    profileOk &&
    tradesCount > 0 &&
    rlsBlocked &&
    emptyTrades === 0 &&
    mfOk &&
    sessionRef.includes("vasclfbyzwlhngbiwiaq"),
  auth: {
    sign_in: authOk ? "pass" : signInError?.message,
    session_host: sessionRef,
    profile_pro: profileOk,
    primary_trade_count: tradesCount,
  },
  authorization: {
    free_cannot_read_primary_trades: rlsBlocked,
    empty_account_trade_count: emptyTrades,
  },
  financial,
  expected: manifest.expected_financial,
  browser_preview_verification: "pending (Vercel SSO — PO manual)",
}

console.log(JSON.stringify(report, null, 2))
process.exit(report.ok ? 0 : 1)
}