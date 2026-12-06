#!/usr/bin/env node
/**
 * S2-005 integrated staging: chain social + journal closure probes.
 */
import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import { dirname, resolve } from "node:path"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..")

const scripts = [
  "staging:p2-001-closure",
  "staging:s2-001-verify",
  "staging:s2-003-verify",
  "staging:s2-004-verify",
]

const results = {}
let ok = true

for (const script of scripts) {
  const run = spawnSync("npm", ["run", script], {
    cwd: root,
    encoding: "utf8",
    env: process.env,
  })
  results[script] = {
    exit_code: run.status ?? 1,
    ok: run.status === 0,
    stderr_tail: (run.stderr || "").split("\n").slice(-3).join("\n"),
  }
  if (run.status !== 0) ok = false
}

const report = {
  package: "S2-005",
  staging_ref: "vasclfbyzwlhngbiwiaq",
  chained_verification: results,
  ok,
}

console.log(JSON.stringify(report, null, 2))
process.exit(ok ? 0 : 1)