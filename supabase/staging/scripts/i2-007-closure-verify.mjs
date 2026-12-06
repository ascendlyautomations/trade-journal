#!/usr/bin/env node
/**
 * I2-007 — final Phase 2 staging verification aggregator (sanitized JSON).
 */
import { resolve } from "node:path"
import { execSync } from "node:child_process"
import { stagingRootPath } from "./lib/load-staging-env.mjs"

const root = stagingRootPath()

function run(script) {
  return JSON.parse(
    execSync(`node "${resolve(root, "scripts", script)}"`, { encoding: "utf8" })
  )
}

const report = {
  package: "I2-007",
  staging_ref: "vasclfbyzwlhngbiwiaq",
  commit: execSync("git rev-parse HEAD", {
    cwd: resolve(root, "../.."),
    encoding: "utf8",
  }).trim(),
  wp000e: run("wp000e-verify.mjs"),
  i2_003: run("i2-003-verify.mjs"),
  i2_004: run("i2-004-verify.mjs"),
  i2_006: run("i2-006-acceptance-probes.mjs"),
  ok: false,
}

report.ok =
  report.wp000e?.ok &&
  report.i2_003?.ok &&
  report.i2_004?.ok &&
  report.i2_006?.ok

console.log(JSON.stringify(report, null, 2))
process.exit(report.ok ? 0 : 1)