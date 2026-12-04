#!/usr/bin/env bash
# WP-000C: staging-only platform alignment (no schema reset).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
TRADETRAXS_STAGING_ROOT="$ROOT/supabase/staging"
# shellcheck source=supabase/staging/scripts/lib/project-guard.sh
source "$ROOT/supabase/staging/scripts/lib/project-guard.sh"
tradetraxs_load_staging_local_env
tradetraxs_prepend_pg_client_path

tradetraxs_assert_staging_env

if [[ -z "${TRADETRAXS_STAGING_DATABASE_URL:-}" ]]; then
  echo "error: set TRADETRAXS_STAGING_DATABASE_URL" >&2
  exit 1
fi

tradetraxs_assert_staging_live_database "$TRADETRAXS_STAGING_DATABASE_URL"

BOOT="$ROOT/supabase/staging/bootstrap"
GEN="$ROOT/supabase/staging/scripts/generate-wp000c-storage-policies.py"

if [[ ! -f "$BOOT/003_wp000c_storage_policies.sql" ]]; then
  python3 "$GEN"
fi

PSQL=(psql "$TRADETRAXS_STAGING_DATABASE_URL" -v ON_ERROR_STOP=1)

echo "WP-000C: apply storage buckets (002) ..."
"${PSQL[@]}" -f "$BOOT/002_wp000c_storage_buckets.sql"

echo "WP-000C: apply storage policies (003, production catalog) ..."
"${PSQL[@]}" -f "$BOOT/003_wp000c_storage_policies.sql"

echo "WP-000C: private schema broadcast parity (patch 000) ..."
"${PSQL[@]}" -f "$BOOT/000_private_schema_supplement.sql"

echo "WP-000C: realtime publication membership (004) ..."
"${PSQL[@]}" -f "$BOOT/004_wp000c_realtime_publication.sql"

echo "WP-000C: staging integration isolation (005) ..."
"${PSQL[@]}" -f "$BOOT/005_wp000c_staging_integration_isolation.sql"

echo "WP-000C platform alignment complete. Run ./supabase/staging/scripts/run-verify.sh baseline"