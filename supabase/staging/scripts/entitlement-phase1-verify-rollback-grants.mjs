#!/usr/bin/env node
/**
 * Validates post-migration EXECUTE grants against Phase 1 expectations and pre-migration snapshot summary.
 * Does not apply rollback SQL.
 */
import { readFileSync, existsSync } from "node:fs"
import { resolve } from "node:path"
import { loadStagingDotEnv, assertStagingSupabaseUrl } from "./lib/load-staging-env.mjs"
import { rpc, testResult, summarize } from "./lib/entitlement-phase1-regression-helpers.mjs"

loadStagingDotEnv()
assertStagingSupabaseUrl()

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const summaryPath = resolve(
  import.meta.dirname,
  "../artifacts/entitlement-phase1-pre-migration-grants-summary.json"
)

if (!url || !anonKey || !serviceKey) {
  console.error("Missing staging Supabase env")
  process.exit(2)
}

const results = []
function record(r) {
  results.push(r)
  console.log(`[${r.status.toUpperCase()}] ${r.id}`)
}

if (existsSync(summaryPath)) {
  const snap = JSON.parse(readFileSync(summaryPath, "utf8"))
  record(
    testResult(
      "rollback.snapshot.present",
      "rollback",
      "pre-migration summary on disk",
      `auth_exec=${snap.summary?.auth_exec}`,
      snap.summary?.auth_exec === 454
    )
  )
  for (const fn of snap.privileged_rpcs_before ?? []) {
    if (fn.proname === "redeem_creator_access_code") {
      record(
        testResult(
          "rollback.snapshot.redeem_was_public",
          "rollback",
          "pre-migration auth_exec true",
          String(fn.auth_exec),
          fn.auth_exec === true
        )
      )
    }
  }
} else {
  record(
    testResult(
      "rollback.snapshot.present",
      "rollback",
      "file exists",
      "missing",
      false,
      "Run entitlement-phase1-capture-function-grants.mjs for full rollback replay"
    )
  )
}

const redeemAnon = await rpc(url, anonKey, null, "redeem_creator_access_code", {
  p_code: "X",
  p_user_id: "00000000-0000-0000-0000-000000000001",
})
record(
  testResult(
    "rollback.post.redeem_not_anon",
    "rollback",
    "403/401",
    String(redeemAnon.status),
    redeemAnon.status === 401 || redeemAnon.status === 403
  )
)

const { createClient } = await import("@supabase/supabase-js")
const service = createClient(url, serviceKey)
const { error: srErr } = await service.rpc("redeem_creator_access_code", {
  p_code: "INVALID",
  p_user_id: "00000000-0000-0000-0000-000000000001",
})
record(
  testResult(
    "rollback.post.redeem_service_executable",
    "rollback",
    "callable (returns invalid/no error on permission)",
    srErr?.message ?? "ok",
    !srErr || /invalid|no_profile|not/i.test(srErr.message)
  )
)

const counts = summarize(results)
console.log("Summary:", counts)
process.exit(counts.fail > 0 ? 1 : 0)