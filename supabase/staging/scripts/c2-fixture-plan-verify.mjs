#!/usr/bin/env node
/**
 * Validates c2-communication-plan.json shape — does not seed data.
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { stagingRootPath } from "./lib/load-staging-env.mjs"

const root = stagingRootPath()
const plan = JSON.parse(
  readFileSync(resolve(root, "fixtures/wp000e/c2-communication-plan.json"), "utf8")
)
JSON.parse(readFileSync(resolve(root, "fixtures/manifest.json"), "utf8"))
const cred = JSON.parse(
  readFileSync(resolve(root, "fixtures/.credentials.local.json"), "utf8")
)

const roles = new Set((cred.accounts || []).map((a) => a.role))
const errors = []

if (plan.namespace !== "wp000e:v1") errors.push("namespace must be wp000e:v1")
if (!Array.isArray(plan.rooms) || plan.rooms.length < 1) errors.push("rooms required")
for (const room of plan.rooms || []) {
  for (const [slot, role] of Object.entries(room.members || {})) {
    if (role != null && !roles.has(role)) errors.push(`unknown role ${role} in ${room.key}/${slot}`)
  }
}

if (errors.length) {
  console.error(JSON.stringify({ ok: false, errors }, null, 2))
  process.exit(1)
}
console.log(JSON.stringify({ ok: true, rooms: plan.rooms.length, rolesChecked: roles.size }, null, 2))