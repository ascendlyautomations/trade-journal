#!/usr/bin/env node
/**
 * Batch 3 — authenticated staging RPC smoke (anon JWT only, no service role).
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { createClient } from "@supabase/supabase-js"
import { loadStagingDotEnv, stagingRootPath } from "./lib/load-staging-env.mjs"

const stagingRoot = stagingRootPath()
loadStagingDotEnv()

const BLOCKED_REF = "fobudrkniacatvilbofw"
const EXPECTED_REF = process.env.TRADETRAXS_STAGING_PROJECT_REF || "vasclfbyzwlhngbiwiaq"
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || ""

if (!url.includes(EXPECTED_REF)) {
  throw new Error(`staging URL ref mismatch (expected ${EXPECTED_REF})`)
}
if (url.includes(BLOCKED_REF)) {
  throw new Error("production project ref blocked")
}

const cred = JSON.parse(
  readFileSync(resolve(stagingRoot, "fixtures/.credentials.local.json"), "utf8")
)
const primary = cred.accounts.find((a) => a.role === "primary_pro")
if (!primary) throw new Error("wp000e primary_pro missing in credentials fixture")

const anon = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
const { data: signIn, error: signInError } = await anon.auth.signInWithPassword({
  email: primary.email,
  password: primary.password,
})
if (signInError || !signIn.session) {
  throw new Error(`sign-in failed: ${signInError?.message || "no session"}`)
}

const client = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
await client.auth.setSession({
  access_token: signIn.session.access_token,
  refresh_token: signIn.session.refresh_token,
})

const results = {}

async function rpcCheck(name, args) {
  const started = performance.now()
  const { data, error } = await client.rpc(name, args)
  const ms = Math.round(performance.now() - started)
  if (error) {
    results[name] = { ok: false, ms, code: error.code, message: error.message }
    return null
  }
  const payload =
    data && typeof data === "object"
      ? JSON.stringify(data).length
      : String(data ?? "").length
  results[name] = { ok: true, ms, payloadBytes: payload }
  return data
}

const home = await rpcCheck("rpc_v1_trade_rooms_home_bootstrap", {
  p_limit: 10,
  p_scope: "all",
})
const homeRoomId =
  home?.data?.your_rooms?.[0]?.id ?? home?.data?.popular?.[0]?.id ?? null

if (homeRoomId) {
  await rpcCheck("rpc_v1_room_bootstrap", {
    p_room_id: homeRoomId,
    p_message_limit: 5,
    p_mark_read: false,
  })
} else {
  results.rpc_v1_room_bootstrap = {
    ok: false,
    skipped: true,
    reason: "no room id in home bootstrap response",
  }
}

await rpcCheck("rpc_v1_activity_bootstrap", { p_limit: 10 })

if (homeRoomId) {
  const stranger = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  const free = cred.accounts.find((a) => a.role === "free_trader")
  const { data: freeSign } = await stranger.auth.signInWithPassword({
    email: free.email,
    password: free.password,
  })
  if (freeSign.session) {
    await stranger.auth.setSession({
      access_token: freeSign.session.access_token,
      refresh_token: freeSign.session.refresh_token,
    })
    const { error: denied } = await stranger.rpc("rpc_v1_room_bootstrap", {
      p_room_id: homeRoomId,
      p_message_limit: 5,
      p_mark_read: false,
    })
    results.unauthorized_private_room_bootstrap = {
      ok: Boolean(denied),
      code: denied?.code ?? null,
    }
  }
}

const failed = Object.values(results).filter(
  (r) => r && r.ok === false && !r.skipped
).length

console.log(
  JSON.stringify(
    {
      projectRef: EXPECTED_REF,
      viewerId: signIn.user.id,
      results,
      failed,
    },
    null,
    2
  )
)

if (failed > 0) process.exit(1)