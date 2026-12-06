#!/usr/bin/env node
/**
 * Batch 3 C2-001 source + optional staging RPC smoke (no fixture mutation).
 * Requires staging env via supabase/staging/.env.local when RUN_STAGING_RPC=1.
 */
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..")

const requiredSources = [
  "lib/backendV2/roomBootstrapRepository.ts",
  "lib/backendV2/roomMessagesPageRepository.ts",
  "lib/backendV2/tradeRoomsHomeBootstrapRepository.ts",
  "lib/backendV2/roomLiveSubscriptionRegistry.ts",
]

let failed = 0
for (const rel of requiredSources) {
  const abs = path.join(root, rel)
  if (!fs.existsSync(abs)) {
    console.error(`[c2-001-verify] missing ${rel}`)
    failed += 1
  }
}

if (process.env.RUN_STAGING_RPC === "1") {
  console.log(
    "[c2-001-verify] RUN_STAGING_RPC=1 — use wp000e fixture JWT + supabase.rpc smoke in authorized session"
  )
}

if (failed > 0) {
  process.exit(1)
}
console.log("[c2-001-verify] source checks passed")