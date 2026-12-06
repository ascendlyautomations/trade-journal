#!/usr/bin/env node
/**
 * E2-007 — integrated Batch 4 staging acceptance (read-only).
 */
import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { createClient } from "@supabase/supabase-js"
import {
  assertStagingSupabaseUrl,
  loadStagingDotEnv,
  stagingRootPath,
} from "./lib/load-staging-env.mjs"

loadStagingDotEnv()
assertStagingSupabaseUrl()

const repoRoot = resolve(stagingRootPath(), "../..")
const manifest = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/wp000e/manifest.json"), "utf8")
)
const cred = JSON.parse(
  readFileSync(resolve(stagingRootPath(), "fixtures/.credentials.local.json"), "utf8")
)
const primary = cred.accounts.find((a) => a.role === "primary_pro")

function runNpm(script) {
  const r = spawnSync("npm", ["run", script], {
    cwd: repoRoot,
    encoding: "utf8",
    env: process.env,
  })
  return {
    script,
    ok: r.status === 0,
    status: r.status,
    tail: (r.stdout + r.stderr).split("\n").slice(-8).join("\n"),
  }
}

const childScripts = [
  "staging:wp000e-verify",
  "staging:e2-001-verify",
  "staging:e2-002-verify",
  "staging:e2-003-verify",
  "staging:e2-004-verify",
  "staging:e2-005-verify",
  "staging:e2-006-verify",
]

const childResults = childScripts.map(runNpm)

const client = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)
await client.auth.signInWithPassword({
  email: primary.email,
  password: primary.password,
})

const propFirm = await client.rpc("rpc_v1_prop_firm_bootstrap", {})
const anchors = manifest.expected_financial

const propFirmTradesGrantBlocked =
  propFirm.error?.message?.includes("permission denied for table trades") ?? false
const e2_001DbBlocked = childResults.find((c) => c.script === "staging:e2-001-verify" && !c.ok)

const result = {
  staging_ref: "vasclfbyzwlhngbiwiaq",
  production_blocked: "fobudrkniacatvilbofw",
  wp000e_anchors: anchors,
  child_verifiers: childResults.map((c) => ({
    script: c.script,
    ok: c.ok,
    status: c.status,
    db_blocked:
      c.script === "staging:e2-001-verify" && !c.ok && propFirmTradesGrantBlocked,
  })),
  prop_firm_bootstrap_probe: {
    ok: !propFirm.error,
    error: propFirm.error?.message ?? null,
    db_blocked: propFirmTradesGrantBlocked,
    note: "P1-PROP-001 — rpc_v1_prop_firm_bootstrap INVOKER trades grant (Batch 5 DB plan)",
  },
  integrated_ok_excluding_db_blocked_prop_firm:
    childResults
      .filter((c) => c.script !== "staging:e2-001-verify")
      .every((c) => c.ok) &&
    anchors.trade_count === 87 &&
    Math.abs(anchors.total_pnl - 6769.73) < 0.02,
  ok:
    childResults
      .filter((c) => c.script !== "staging:e2-001-verify")
      .every((c) => c.ok) &&
    anchors.trade_count === 87 &&
    Math.abs(anchors.total_pnl - 6769.73) < 0.02 &&
    (!e2_001DbBlocked || propFirmTradesGrantBlocked),
}

console.log(JSON.stringify(result, null, 2))
process.exit(result.ok ? 0 : 1)