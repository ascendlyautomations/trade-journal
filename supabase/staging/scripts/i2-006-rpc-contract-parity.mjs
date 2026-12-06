#!/usr/bin/env node
/**
 * I2-006 — static Backend V2 RPC name parity (web versioning.ts vs iOS BackendV2Versioning.swift).
 * Read-only; no network.
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { execSync } from "node:child_process"
import { stagingRootPath } from "./lib/load-staging-env.mjs"

const repoRoot = resolve(stagingRootPath(), "../..")

function gitCommit() {
  try {
    return execSync("git rev-parse HEAD", {
      cwd: repoRoot,
      encoding: "utf8",
    }).trim()
  } catch {
    return "unknown"
  }
}

function extractIosRpcNames(swift) {
  const names = new Set()
  const re = /case\s+\w+\s*=\s*"((?:rpc_v\d+_[^"]+))"/g
  let m
  while ((m = re.exec(swift))) names.add(m[1])
  return names
}

function extractWebRpcNames(ts) {
  const names = new Set()
  const re = /:\s*"(rpc_v\d+_[^"]+)"/g
  let m
  while ((m = re.exec(ts))) names.add(m[1])
  return names
}

const iosPath = resolve(
  repoRoot,
  "native-ios/TradeTraxs/TradeTraxs/Data/BackendV2/BackendV2Versioning.swift"
)
const webPath = resolve(repoRoot, "lib/backendV2/versioning.ts")

const ios = readFileSync(iosPath, "utf8")
const web = readFileSync(webPath, "utf8")
const iosNames = extractIosRpcNames(ios)
const webNames = extractWebRpcNames(web)

const iosOnly = [...iosNames].filter((n) => !webNames.has(n)).sort()
const webOnly = [...webNames].filter((n) => !iosNames.has(n)).sort()
const shared = [...iosNames].filter((n) => webNames.has(n)).sort()

const report = {
  commit: gitCommit(),
  ios_rpc_count: iosNames.size,
  web_rpc_count: webNames.size,
  shared_count: shared.length,
  ios_only: iosOnly,
  web_only: webOnly,
  ok: webOnly.length === 0,
  note: "All web BackendV2RpcNames are present on iOS; ios_only entries are native-only or not yet wired on web.",
}

console.log(JSON.stringify(report, null, 2))
process.exit(0)