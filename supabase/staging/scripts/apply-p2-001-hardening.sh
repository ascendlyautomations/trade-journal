#!/usr/bin/env bash
# P2-001 — apply staging API hardening + snapshot privileges for rollback.
set -euo pipefail
STAGING_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_ROOT="$(cd "$STAGING_ROOT/../.." && pwd)"
ART="$STAGING_ROOT/artifacts"
# shellcheck source=supabase/staging/scripts/lib/project-guard.sh
source "$STAGING_ROOT/scripts/lib/project-guard.sh"

export TRADETRAXS_ENV=staging
tradetraxs_load_staging_local_env
export TRADETRAXS_ALLOWED_STAGING_PROJECT_REF="${TRADETRAXS_ALLOWED_STAGING_PROJECT_REF:-vasclfbyzwlhngbiwiaq}"
export TRADETRAXS_STAGING_PROJECT_REF="${TRADETRAXS_STAGING_PROJECT_REF:-vasclfbyzwlhngbiwiaq}"

tradetraxs_assert_staging_env
DB_URL="${TRADETRAXS_STAGING_DATABASE_URL:?}"
tradetraxs_assert_staging_live_database "$DB_URL"

mkdir -p "$ART"
BEFORE="${ART}/p2-001-privileges-before.json"
if [[ ! -f "$BEFORE" ]]; then
  echo "Snapshotting privileges before apply → $BEFORE"
  psql "$DB_URL" -X -qAt -c "
copy (
  select json_agg(row_to_json(t) order by table_name, privilege_type)
  from (
    select table_name, privilege_type
    from information_schema.role_table_grants
    where grantee = 'authenticated' and table_schema = 'public'
  ) t
) to stdout;" > "$BEFORE"
fi

psql "$DB_URL" -v ON_ERROR_STOP=1 -f "$STAGING_ROOT/bootstrap/007_p2_001_staging_api_hardening.sql"

AFTER="${ART}/p2-001-privileges-after.json"
psql "$DB_URL" -X -qAt -c "
copy (
  select json_agg(row_to_json(t) order by table_name, privilege_type)
  from (
    select table_name, privilege_type
    from information_schema.role_table_grants
    where grantee = 'authenticated' and table_schema = 'public'
  ) t
) to stdout;" > "$AFTER"

echo "ok: P2-001 hardening applied; after snapshot → $AFTER"