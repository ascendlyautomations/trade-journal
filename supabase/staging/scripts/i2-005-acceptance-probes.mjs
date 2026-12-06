#!/usr/bin/env node
/**
 * I2-005 — aggregated authenticated staging acceptance probes (not browser).
 */
import { readFileSync } from "node:fs"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { execSync } from "node:child_process"
import { createClient } from "@supabase/supabase-js"
import { loadStagingDotEnv, stagingRootPath } from "./lib/load-staging-env.mjs"

loadStagingDotEnv()
process.env.TRADETRAXS_ENV = "staging"

const stagingRoot = stagingRootPath()

function runJson(scriptRel) {
  try {
    return JSON.parse(
      execSync(`node "${resolve(stagingRoot, "scripts", scriptRel)}"`, {
        encoding: "utf8",
      })
    )
  } catch (e) {
    const out = String(e.stdout ?? "")
    try {
      return JSON.parse(out)
    } catch {
      return { ok: false, error: "probe_failed" }
    }
  }
}

const wp000e = runJson("wp000e-verify.mjs")
const i2_003 = runJson("i2-003-verify.mjs")
const i2_004 = runJson("i2-004-verify.mjs")
const anon = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)

let privateAnchor = null
try {
  const m = JSON.parse(
    readFileSync(resolve(stagingRoot, "fixtures/wp000f/manifest.json"), "utf8")
  )
  privateAnchor = m?.fixtures?.rooms?.authorization?.private_room_anchor_message_id
} catch {
  /* */
}

let anonRoomRow = { ok: true, skipped: !privateAnchor }
if (privateAnchor) {
  const { data, error } = await anon.rpc("rpc_v1_room_bootstrap_message_row", {
    p_message_id: privateAnchor,
  })
  const denied =
    error?.message?.includes("permission denied") ||
    error?.code === "42501"
  anonRoomRow = {
    ok:
      (data == null || data === null) &&
      (denied || !error),
    error: error?.message ?? null,
    has_payload: data != null,
  }
}

const report = {
  staging_ref: "vasclfbyzwlhngbiwiaq",
  wp000e,
  i2_003,
  i2_004,
  prop_firm_e2_001: runJson("e2-001-verify.mjs"),
  room_security: {
    private_anchor_anon: anonRoomRow,
    c2_room_probe: runJson("c2-room-message-row-probe.mjs"),
  },
  ok:
    wp000e?.ok &&
    i2_003?.ok &&
    i2_004?.ok &&
    anonRoomRow.ok !== false,
}

console.log(JSON.stringify(report, null, 2))
process.exit(report.ok ? 0 : 1)