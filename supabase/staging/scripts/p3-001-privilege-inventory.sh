#!/usr/bin/env bash
# Snapshot service_role table/column/sequence privileges (staging or production read-only).
set -euo pipefail
STAGING_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_ROOT="$(cd "$STAGING_ROOT/../.." && pwd)"
# shellcheck source=supabase/staging/scripts/lib/project-guard.sh
source "$STAGING_ROOT/scripts/lib/project-guard.sh"
tradetraxs_prepend_pg_client_path

OUT="${1:-}"
DB_URL="${2:-${TRADETRAXS_STAGING_DATABASE_URL:-}}"
if [[ -z "$OUT" || -z "$DB_URL" ]]; then
  echo "usage: $0 <out.json> [database_url]" >&2
  exit 1
fi

mkdir -p "$(dirname "$OUT")"
psql "$DB_URL" -X -qAt -c "
SELECT json_build_object(
  'captured_at', to_char(now() at time zone 'utc', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"'),
  'table_grants',
    COALESCE((
      SELECT json_agg(row_to_json(t) ORDER BY table_schema, table_name, privilege_type)
      FROM (
        SELECT table_schema, table_name, privilege_type
        FROM information_schema.role_table_grants
        WHERE grantee = 'service_role'
          AND table_schema IN ('public', 'demo', 'private')
      ) t
    ), '[]'::json),
  'column_grants',
    COALESCE((
      SELECT json_agg(row_to_json(c) ORDER BY table_schema, table_name, column_name, privilege_type)
      FROM (
        SELECT table_schema, table_name, column_name, privilege_type
        FROM information_schema.column_privileges
        WHERE grantee = 'service_role'
          AND table_schema IN ('public', 'demo', 'private')
      ) c
    ), '[]'::json),
  'sequence_grants',
    COALESCE((
      SELECT json_agg(row_to_json(s) ORDER BY object_schema, object_name, privilege_type)
      FROM (
        SELECT object_schema, object_name, privilege_type
        FROM information_schema.usage_privileges
        WHERE grantee = 'service_role'
          AND object_type = 'SEQUENCE'
          AND object_schema IN ('public', 'demo')
      ) s
    ), '[]'::json)
);" > "$OUT"

echo "ok: privilege inventory → $OUT"