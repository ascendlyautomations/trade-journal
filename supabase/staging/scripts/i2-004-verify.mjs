#!/usr/bin/env node
/**
 * Post wp000f expansion verification (authenticated + counts).
 */
import { readFileSync } from "node:fs"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { execSync } from "node:child_process"
import { createClient } from "@supabase/supabase-js"
import {
  assertStagingSupabaseUrl,
  loadStagingDotEnv,
  stagingRootPath,
} from "./lib/load-staging-env.mjs"

loadStagingDotEnv()
assertStagingSupabaseUrl()

const manifestPath = resolve(stagingRootPath(), "fixtures/wp000f/manifest.json")
let manifest
try {
  manifest = JSON.parse(readFileSync(manifestPath, "utf8"))
} catch {
  console.error("wp000f manifest missing — run i2-004-seed first")
  process.exit(1)
}

const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8")
)

async function clientForRole(role) {
  const acct = cred.accounts.find((a) => a.role === role)
  const client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
  await client.auth.signInWithPassword({
    email: acct.email,
    password: acct.password,
  })
  return { client, acct }
}

const dbUrl = process.env.TRADETRAXS_STAGING_DATABASE_URL
const counts = JSON.parse(
  execSync(
    `psql "${dbUrl}" -X -t -A -v ON_ERROR_STOP=1 -c "SELECT json_build_object(
      'wp000e_trades', (SELECT count(*) FROM public.trades WHERE import_fingerprint LIKE 'wp000e:v1:%'),
      'wp000e_pnl', (SELECT round(coalesce(sum(pnl),0)::numeric,2) FROM public.trades WHERE import_fingerprint LIKE 'wp000e:v1:%'),
      'wp000f_trades', (SELECT count(*) FROM public.trades WHERE import_fingerprint LIKE 'wp000f:v1:%'),
      'wp000f_rooms', (SELECT count(*) FROM public.rooms WHERE slug LIKE 'wp000f-%')
    );"`,
    { encoding: "utf8" }
  ).trim()
)

const auth = {}
const roomMeta = manifest.fixtures?.rooms
if (roomMeta?.authorization?.private_room_anchor_message_id) {
  const msgId = roomMeta.authorization.private_room_anchor_message_id
  for (const role of ["secondary_pro", "free_trader", "primary_pro"]) {
    const { client } = await clientForRole(role)
    const { data, error } = await client.rpc("rpc_v1_room_bootstrap_message_row", {
      p_message_id: msgId,
    })
    auth[`room_message_row_${role}`] = {
      ok: role === "primary_pro" ? !error && data?.id === msgId : !error && (data == null || data?.id !== msgId),
      error: error?.message ?? null,
      has_payload: data != null && data?.id === msgId,
    }
    await client.auth.signOut()
  }
}

const { client: nonPart } = await clientForRole(
  manifest.fixtures?.messaging?.nonparticipant_role ?? "free_trader"
)
const isoConv = manifest.fixtures?.messaging?.nonparticipant_probe_conversation_id
const { data: isoMsgs, error: isoErr } = await nonPart
  .from("direct_messages")
  .select("id")
  .eq("conversation_id", isoConv)
  .limit(1)
auth.conversation_nonparticipant = {
  ok: !isoErr && (!isoMsgs || isoMsgs.length === 0),
  error: isoErr?.message ?? null,
}

const report = {
  ok:
    counts.wp000e_trades === manifest.preserve_wp000e_anchors.trade_count &&
    Number(counts.wp000e_pnl) === manifest.preserve_wp000e_anchors.total_pnl &&
    counts.wp000f_trades === manifest.fixtures?.journal_secondary?.expected_trade_count &&
    Object.values(auth).every((v) => v.ok !== false),
  counts,
  authorization: auth,
  manifest_namespace: manifest.namespace,
}

console.log(JSON.stringify(report, null, 2))
process.exit(report.ok ? 0 : 1)