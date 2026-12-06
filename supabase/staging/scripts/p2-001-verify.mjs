#!/usr/bin/env node
/**
 * P2-001 verification — WP-000E accounts, session RPC, grants, cross-user isolation.
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { createClient } from "@supabase/supabase-js"
import {
  assertStagingSupabaseUrl,
  loadStagingDotEnv,
  stagingRootPath,
} from "./lib/load-staging-env.mjs"
import { assertWp000eEnv } from "../fixtures/wp000e/guard.mjs"

loadStagingDotEnv()
assertStagingSupabaseUrl()
assertWp000eEnv()

const cred = JSON.parse(
  readFileSync(
    resolve(stagingRootPath(), "fixtures/.credentials.local.json"),
    "utf8"
  )
)

const rolesExpect = {
  primary_pro: { pro: true },
  free_trader: { pro: false },
  trial_trader: { trial: true },
  expired_trader: { expired: true },
  private_trader: { private: true },
  onboarding_empty: { onboarding: false },
}

async function signIn(email, password) {
  const anon = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
  const { data, error } = await anon.auth.signInWithPassword({ email, password })
  if (error) throw error
  const client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
  await client.auth.setSession({
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
  })
  return { client, userId: data.user.id }
}

async function sessionRpc(client) {
  const t0 = performance.now()
  const { data, error } = await client.rpc("rpc_v1_session_bootstrap")
  const ms = Math.round(performance.now() - t0)
  const bytes = data ? JSON.stringify(data).length : 0
  return { data, error, ms, bytes }
}

const results = []
let primaryUserId = null
let secondaryUserId = null

for (const account of cred.accounts) {
  const role = account.role
  const row = { role, email: account.email }
  try {
    const { client, userId } = await signIn(account.email, account.password)
    const rpc = await sessionRpc(client)
    row.rpc_ok = !rpc.error
    row.rpc_ms = rpc.ms
    row.rpc_bytes = rpc.bytes
    row.rpc_err = rpc.error?.message?.slice(0, 120) ?? null

    if (rpc.data?.data?.session_profile) {
      const sp = rpc.data.data.session_profile
      row.subscription_status = sp.subscription_status
      row.is_pro = sp.is_pro
      row.onboarding_completed = sp.onboarding_completed
      row.is_private = sp.is_private
      row.accounts_count = rpc.data.data.accounts_summary?.length ?? 0
      row.dm_unread = rpc.data.data.badges?.dm_unread
      row.notifications_unread = rpc.data.data.badges?.notifications_unread
    }

  if (role === "primary_pro") primaryUserId = userId
  if (role === "secondary_pro") secondaryUserId = userId

    const exp = rolesExpect[role]
    if (exp?.pro) row.entitlement_ok = row.is_pro === true || row.subscription_status === "active"
    if (exp?.free) row.entitlement_ok = row.is_pro !== true
    if (exp?.trial) row.entitlement_ok = row.subscription_status === "trialing"
    if (exp?.expired) row.entitlement_ok = row.subscription_status === "canceled"
    if (exp?.onboarding === false) row.onboarding_ok = row.onboarding_completed === false
    if (exp?.private) row.private_ok = row.is_private === true
  } catch (e) {
    row.error = String(e.message ?? e)
  }
  results.push(row)
  await createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ).auth.signOut()
}

let crossUserBlocked = null
if (primaryUserId && secondaryUserId) {
  const { client } = await signIn(
    cred.accounts.find((a) => a.role === "primary_pro").email,
    cred.accounts.find((a) => a.role === "primary_pro").password
  )
  const { data, error } = await client
    .from("profiles")
    .select("id, subscription_status, stripe_customer_id")
    .eq("id", secondaryUserId)
    .maybeSingle()
  crossUserBlocked =
    error != null || data == null || data.subscription_status == null
  await client.auth.signOut()
}

const tradesColumnSafe = await (async () => {
  const { client } = await signIn(
    cred.accounts.find((a) => a.role === "primary_pro").email,
    cred.accounts.find((a) => a.role === "primary_pro").password
  )
  const { data: ownTrade } = await client
    .from("trades")
    .select("id, pnl, notes")
    .limit(1)
    .maybeSingle()
  const notesLeak = ownTrade && "notes" in ownTrade && ownTrade.notes !== undefined
  await client.auth.signOut()
  return !notesLeak
})()

const summary = {
  project_ref: assertStagingSupabaseUrl(),
  accounts: results,
  cross_user_private_profile_blocked: crossUserBlocked,
  trades_journal_column_boundary: tradesColumnSafe,
  ok:
    results.every((r) => r.rpc_ok) &&
    crossUserBlocked === true &&
    tradesColumnSafe === true,
}

console.log(JSON.stringify(summary, null, 2))
process.exit(summary.ok ? 0 : 1)