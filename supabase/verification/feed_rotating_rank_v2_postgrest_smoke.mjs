#!/usr/bin/env node
/**
 * PostgREST smoke for rpc_v2_feed_bootstrap (not SQL editor).
 *
 * Requires:
 *   SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL)
 *   SUPABASE_USER_JWT — short-lived access token for a real user (not service_role)
 *
 * Usage:
 *   SUPABASE_USER_JWT=eyJ… node supabase/verification/feed_rotating_rank_v2_postgrest_smoke.mjs
 */
import assert from "node:assert/strict"

const base = (
  process.env.SUPABASE_URL ??
  process.env.NEXT_PUBLIC_SUPABASE_URL ??
  ""
).replace(/\/$/, "")
const jwt = process.env.SUPABASE_USER_JWT?.trim() ?? ""
const anonKey = process.env.SUPABASE_ANON_KEY?.trim() ?? ""

if (!base || !jwt) {
  console.error(
    "Set SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) and SUPABASE_USER_JWT"
  )
  process.exit(2)
}

const rpc = "rpc_v2_feed_bootstrap"
const url = `${base}/rest/v1/rpc/${rpc}`
const frozen = new Date().toISOString()
const body = {
  p_scope: "global",
  p_content_filter: "all",
  p_limit: 8,
  p_session_seed: `postgrest-smoke-${Date.now()}`,
  p_rank_frozen_at: frozen,
}

const headers = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${jwt}`,
  Accept: "application/json",
}
if (anonKey) headers.apikey = anonKey

async function call(method) {
  const res = await fetch(url, { method, headers, body: JSON.stringify(body) })
  const text = await res.text()
  let json = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
  }
  return { status: res.status, text, json }
}

console.log("rpc_v2_feed_bootstrap PostgREST smoke")
console.log("POST", url)

const post = await call("POST")
console.log("POST status:", post.status)
if (post.status !== 200) {
  console.error("POST body:", post.text.slice(0, 800))
}
assert.equal(
  post.status,
  200,
  `expected HTTP 200 on POST, got ${post.status} (25006/read-only often surfaces here while RPC is STABLE)`
)
assert.ok(post.json?.data?.items || post.json?.items, "response must include feed items")
assert.ok(
  !String(post.text).includes("25006"),
  "must not hit read-only transaction error"
)

const get = await call("GET")
console.log("GET status:", get.status, "(informational; clients use POST only)")

console.log("PASS — v2 feed bootstrap succeeds over PostgREST POST")