#!/usr/bin/env node
/**
 * Build rollback SQL that restores exact pre-apply service_role grants from before/after inventories.
 */
import { readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"

const [beforePath, afterPath, outPath] = process.argv.slice(2)
if (!beforePath || !afterPath || !outPath) {
  console.error(
    "usage: p3-001-generate-rollback-from-diff.mjs <before.json> <after.json> <rollback.sql>"
  )
  process.exit(2)
}

const before = JSON.parse(readFileSync(beforePath, "utf8"))
const after = JSON.parse(readFileSync(afterPath, "utf8"))

const key = (g) =>
  `${g.table_schema ?? g.object_schema}.${g.table_name ?? g.object_name}:${g.privilege_type}:${g.column_name ?? ""}`

function tableGrantSet(payload) {
  const set = new Set()
  for (const g of payload.table_grants ?? []) {
    set.add(key(g))
  }
  for (const g of payload.column_grants ?? []) {
    set.add(key(g))
  }
  for (const g of payload.sequence_grants ?? []) {
    set.add(key(g))
  }
  return set
}

const beforeSet = tableGrantSet(before)
const afterSet = tableGrantSet(after)

const added = [...afterSet].filter((k) => !beforeSet.has(k))

const lines = ["\\set ON_ERROR_STOP on", ""]
for (const item of added) {
  const [fqn, priv, col] = item.split(":")
  const [schema, name] = fqn.split(".")
  if (!schema || !name || !priv) continue
  if (col) {
    lines.push(
      `REVOKE ${priv} (${col}) ON TABLE ${schema}.${name} FROM service_role;`
    )
    continue
  }
  if (after.sequence_grants?.some((s) => key(s) === item)) {
    lines.push(`REVOKE ${priv} ON SEQUENCE ${schema}.${name} FROM service_role;`)
    continue
  }
  lines.push(`REVOKE ${priv} ON TABLE ${schema}.${name} FROM service_role;`)
}

lines.push("", "SELECT 'p3_001_rollback_applied' AS result;", "")
writeFileSync(outPath, lines.join("\n"))
console.log(`ok: rollback statements ${added.length} → ${outPath}`)