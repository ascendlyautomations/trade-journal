export function sqlStr(s) {
  if (s == null) return "null"
  return `'${String(s).replace(/'/g, "''")}'`
}

export function sqlBool(b) {
  return b ? "true" : "false"
}

export function replicationPreamble(comment) {
  return `-- ${comment}
BEGIN;
SET LOCAL session_replication_role = replica;
`
}

export function replicationEpilogue() {
  return `SET LOCAL session_replication_role = DEFAULT;
COMMIT;
`
}