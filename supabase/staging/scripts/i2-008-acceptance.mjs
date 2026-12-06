#!/usr/bin/env node
/**
 * I2-008 — aggregated read-only acceptance (security + anchors + probes).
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
  package: "I2-008",
  commit: execSync("git rev-parse HEAD", {
    cwd: resolve(root, "../.."),
    encoding: "utf8",
  }).trim(),
  wp000e: run("wp000e-verify.mjs"),
  i2_003: run("i2-003-verify.mjs"),
  i2_004: run("i2-004-verify.mjs"),
  room_security: run("c2-room-message-row-probe.mjs"),
  performance_sample: run("i2-006-performance-probes.mjs"),
  ok: false,
}

report.ok =
  report.wp000e?.ok &&
  report.i2_003?.ok &&
  report.i2_004?.ok &&
  report.room_security?.ok !== false &&
  report.performance_sample?.ok

console.log(JSON.stringify(report, null, 2))
process.exit(report.ok ? 0 : 1)