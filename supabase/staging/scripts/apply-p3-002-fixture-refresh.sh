#!/usr/bin/env bash
# P3-002 — shift synthetic fixture dates on staging (no reset, no prod).
set -euo pipefail
STAGING_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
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

if [[ "${P3_002_FIXTURE_REFRESH_CONFIRM:-}" != "yes" ]]; then
  echo "Dry-run only. Set P3_002_FIXTURE_REFRESH_CONFIRM=yes to apply." >&2
  node "$STAGING_ROOT/scripts/p3-002-inventory.mjs"
  exit 0
fi

mkdir -p "$ART"
node "$STAGING_ROOT/scripts/p3-002-inventory.mjs" | tee "$ART/p3-002-inventory-before.json"

MAX_DATE="$(psql "$DB_URL" -X -t -A -c "SELECT coalesce(max(trade_date)::text,'2025-11-29') FROM public.trades WHERE import_fingerprint LIKE 'wp000e:v1:%';")"
REPO_ROOT="$(cd "$STAGING_ROOT/../.." && pwd)"
SQL_OUT="$(cd "$REPO_ROOT" && node --input-type=module -e "
import { writeFileSync } from 'node:fs';
import { buildRefreshPackage } from './supabase/staging/fixtures/p3-002/build-refresh-sql.mjs';
const pkg = buildRefreshPackage(process.argv[1], process.env.FIXTURE_REFERENCE_DATE);
writeFileSync('${ART}/p3-002-refresh.sql', pkg.sql);
console.log(JSON.stringify({ shift_days: pkg.shiftDays, skip: pkg.skipApply }));
" "$MAX_DATE")"

echo "$SQL_OUT"
if echo "$SQL_OUT" | grep -q '"skip":true'; then
  echo "ok: no shift required"
  exit 0
fi

ROLLBACK="$ART/p3-002-rollback-trades.json"
psql "$DB_URL" -X -qAt -c "
COPY (
  SELECT json_agg(row_to_json(t))
  FROM (
    SELECT id, trade_date, date, entry_time, exit_time, created_at, first_published_at
    FROM public.trades
    WHERE import_fingerprint LIKE 'wp000e:v1:%' OR import_fingerprint LIKE 'wp000f:v1:%'
  ) t
) TO STDOUT;" > "$ROLLBACK"

echo "Applying P3-002 refresh on staging $TRADETRAXS_STAGING_PROJECT_REF ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f "$ART/p3-002-refresh.sql"

node "$STAGING_ROOT/scripts/p3-002-inventory.mjs" | tee "$ART/p3-002-inventory-after.json"
node "$STAGING_ROOT/scripts/wp000e-verify.mjs"
echo "ok: P3-002 refresh applied; rollback trades snapshot → $ROLLBACK"