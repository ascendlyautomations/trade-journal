#!/usr/bin/env node
/**
 * I2-006 — aggregated acceptance (performance + contract parity + prerequisite verifies).
 */
import { resolve } from "node:path"
import { execSync } from "node:child_process"
import { stagingRootPath } from "./lib/load-staging-env.mjs"

const stagingRoot = stagingRootPath()

function runJson(scriptRel) {
  const out = execSync(`node "${resolve(stagingRoot, "scripts", scriptRel)}"`, {
    encoding: "utf8",
  })
  return JSON.parse(out)
}

const report = {
  staging_ref: "vasclfbyzwlhngbiwiaq",
  wp000e: runJson("wp000e-verify.mjs"),
  i2_003: runJson("i2-003-verify.mjs"),
  i2_004: runJson("i2-004-verify.mjs"),
  i2_005: runJson("i2-005-acceptance-probes.mjs"),
  rpc_contract_parity: runJson("i2-006-rpc-contract-parity.mjs"),
  performance: runJson("i2-006-performance-probes.mjs"),
  ok: false,
}

report.ok =
  report.wp000e?.ok &&
  report.i2_003?.ok &&
  report.i2_004?.ok &&
  report.i2_005?.ok &&
  report.performance?.ok &&
  report.performance?.financial_parity?.ok

console.log(JSON.stringify(report, null, 2))
process.exit(report.ok ? 0 : 1)