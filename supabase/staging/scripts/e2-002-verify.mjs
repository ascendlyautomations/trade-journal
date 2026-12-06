#!/usr/bin/env node
/**
 * E2-002 staging — AI analyst/coach read contracts + WP-000E anchors (no live OpenAI).
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { createClient } from "@supabase/supabase-js"
import {
  assertStagingSupabaseUrl,
  loadStagingDotEnv,
  stagingRootPath,
} from "./lib/load-staging-env.mjs"
import { deterministicUuid } from "../fixtures/wp000e/deterministic.mjs"

loadStagingDotEnv()
assertStagingSupabaseUrl()

const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8")
)
const primary = cred.accounts.find((a) => a.role === "primary_pro")
const manifest = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/wp000e/manifest.json"), "utf8")
)

const client = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)
await client.auth.signInWithPassword({
  email: primary.email,
  password: primary.password,
})

const {
  data: { session },
} = await client.auth.getSession()

async function rpcMs(name, args) {
  const t0 = performance.now()
  const { data, error } = await client.rpc(name, args ?? {})
  return {
    ok: !error,
    error: error?.message ?? null,
    ms: Math.round(performance.now() - t0),
    bytes: data ? JSON.stringify(data).length : 0,
    data,
  }
}

const dashboard = await rpcMs("rpc_v1_analytics_dashboard_bootstrap_v3")

function flex(v) {
  if (v == null) return null
  if (typeof v === "number") return v
  return v?.value != null ? Number(v.value) : null
}

let allPresetNet = null
if (dashboard.ok) {
  const presets =
    dashboard.data?.data?.presets ??
    dashboard.data?.data?.scopes?.find((s) => !s.account_id)?.presets
  allPresetNet = flex(presets?.all?.metrics?.net_pnl)
}

const mfTradeId = manifest.expected_financial.mf1_01_trade_id
let tradesList = { ok: false, error: "not_run", ms: 0, pages: 0 }
let mfTrade = null
{
  const t0 = performance.now()
  let cursor = null
  let pages = 0
  let lastError = null
  while (pages < 10 && !mfTrade) {
    const { data, error } = await client.rpc("rpc_v1_trades_list_bootstrap_v2", {
      p_limit: 40,
      p_cursor: cursor,
      p_sort: "newest",
      p_result: "any",
      p_direction: "any",
      p_visibility: "any",
      p_account_mode: "all",
      p_session: "all",
    })
    if (error) {
      lastError = error.message
      break
    }
    pages += 1
    const rows = data?.data?.trades ?? []
    const hit = rows.find((row) => row?.id === mfTradeId)
    if (hit) {
      const pnl =
        typeof hit.pnl === "number"
          ? hit.pnl
          : hit.pnl?.value != null
            ? Number(hit.pnl.value)
            : null
      mfTrade = {
        id: hit.id,
        pnl,
        ai_feedback: hit.ai_feedback ?? null,
      }
      break
    }
    if (!data?.data?.page_meta?.has_more) break
    cursor = data.data.next_cursor
    if (!cursor) break
  }
  tradesList = {
    ok: !lastError,
    error: lastError,
    ms: Math.round(performance.now() - t0),
    pages,
  }
}

const inbox = await client
  .from("ai_coach_conversations")
  .select("id, kind, trade_id, title, scope", { count: "exact" })
  .order("last_message_at", { ascending: false })
  .limit(25)

const fixtureAiConversationId = deterministicUuid("primary:ai:1")
const fixtureAiRow = await client
  .from("ai_coach_conversations")
  .select("id, kind, title")
  .eq("id", fixtureAiConversationId)
  .maybeSingle()

const tradeMessagesProbe = await (async () => {
  if (!session?.access_token) return { skipped: true }
  const t0 = performance.now()
  const url = `${process.env.STAGING_E2_APP_ORIGIN ?? "http://127.0.0.1:3000"}/api/ai/conversations/trade/${encodeURIComponent(mfTradeId)}/messages`
  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${session.access_token}` },
    })
    const bytes = res.headers.get("content-length")
    const body = await res.text()
    return {
      url_kind: "bff_trade_messages_optional",
      status: res.status,
      ms: Math.round(performance.now() - t0),
      bytes: bytes ? Number(bytes) : body.length,
      skipped: res.status === 404 || res.status === 502,
    }
  } catch (e) {
    return {
      url_kind: "bff_trade_messages_optional",
      skipped: true,
      error: String(e?.message ?? e),
    }
  }
})()

const unauthorized = await (async () => {
  const guest = cred.accounts.find((a) => a.role === "showcase_guest")
  if (!guest) return { skipped: true }
  const guestClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
  await guestClient.auth.signInWithPassword({
    email: guest.email,
    password: guest.password,
  })
  const { data, error } = await guestClient
    .from("ai_coach_conversations")
    .select("id")
    .eq("id", fixtureAiConversationId)
    .maybeSingle()
  return {
    guest_sees_primary_ai_conversation: data != null,
    guest_error: error?.message ?? null,
  }
})()

const result = {
  staging_ref: "vasclfbyzwlhngbiwiaq",
  anchors: manifest.expected_financial,
  dashboard_all_net_pnl: allPresetNet,
  mf1_trade: {
    ok: tradesList.ok && mfTrade != null,
    rpc_error: tradesList.error,
    rpc_ms: tradesList.ms,
    pnl: mfTrade?.pnl ?? null,
    has_ai_feedback: Boolean(mfTrade?.ai_feedback?.trim?.()),
  },
  ai_coach_inbox: {
    count: inbox.count ?? null,
    error: inbox.error?.message ?? null,
    kinds: (inbox.data ?? []).map((r) => r.kind),
  },
  wp000e_ai_fixture_conversation: {
    id: fixtureAiConversationId,
    readable_by_owner: fixtureAiRow.data != null,
    kind: fixtureAiRow.data?.kind ?? null,
    error: fixtureAiRow.error?.message ?? null,
  },
  bff_trade_messages: tradeMessagesProbe,
  unauthorized_guest_probe: unauthorized,
  ok:
    dashboard.ok &&
    allPresetNet != null &&
    Math.abs(allPresetNet - manifest.expected_financial.total_pnl) < 0.02 &&
    tradesList.ok &&
    mfTrade != null &&
    Math.abs(Number(mfTrade.pnl) - manifest.expected_financial.mf1_01_pnl) < 0.02 &&
    !inbox.error &&
    (inbox.count ?? 0) >= 1 &&
    fixtureAiRow.data != null &&
    unauthorized.guest_sees_primary_ai_conversation !== true,
}

console.log(JSON.stringify(result, null, 2))
process.exit(result.ok ? 0 : 1)