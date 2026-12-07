#!/usr/bin/env bash
# P3-001 — staging service_role privilege correction (guarded, inventoried, rollback-ready).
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
tradetraxs_prepend_pg_client_path

mkdir -p "$ART"
BEFORE="$ART/p3-001-service-role-privileges-before.json"
AFTER="$ART/p3-001-service-role-privileges-after.json"
ROLLBACK="$ART/p3-001-service-role-rollback.sql"
MODEL="$ART/p3-001-production-service-role-model.json"

echo "Snapshotting service_role privileges (before) ..."
"$STAGING_ROOT/scripts/p3-001-privilege-inventory.sh" "$BEFORE" "$DB_URL"

if [[ -n "${TRADETRAXS_PRODUCTION_DATABASE_URL:-}" ]]; then
  URL_REF="$(tradetraxs_ref_from_url "$TRADETRAXS_PRODUCTION_DATABASE_URL")"
  tradetraxs_assert_production_export_ref "$URL_REF"
  tradetraxs_assert_export_connection_read_only "$TRADETRAXS_PRODUCTION_DATABASE_URL"
  PROD_URL="$(tradetraxs_production_export_database_url)"
  echo "Exporting production service_role model (read-only) → $MODEL"
  "$STAGING_ROOT/scripts/p3-001-privilege-inventory.sh" "$MODEL" "$PROD_URL"
  echo "note: compare $AFTER to $MODEL after apply (operator / CI)"
else
  echo "note: TRADETRAXS_PRODUCTION_DATABASE_URL unset — using per-table public/demo parity SQL (no ALL TABLES default privs)"
fi

SQL="$STAGING_ROOT/corrections/p3-001/001_restore_service_role_table_privileges.sql"
echo "Applying P3-001 service_role correction on staging ref $TRADETRAXS_STAGING_PROJECT_REF ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f "$SQL"

echo "Snapshotting service_role privileges (after) ..."
"$STAGING_ROOT/scripts/p3-001-privilege-inventory.sh" "$AFTER" "$DB_URL"

node "$STAGING_ROOT/scripts/p3-001-generate-rollback-from-diff.mjs" "$BEFORE" "$AFTER" "$ROLLBACK"
cp "$ROLLBACK" "$STAGING_ROOT/corrections/p3-001/artifacts-service-role-rollback.sql"

echo "ok: P3-001 applied; before=$BEFORE after=$AFTER rollback=$ROLLBACK"
echo "Verify: node supabase/staging/scripts/p3-001-service-role-probe.mjs"