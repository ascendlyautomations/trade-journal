#!/usr/bin/env bash
# WP-000B: export (interactive) → artifact scan → staging restore → harden → baseline verify.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
# shellcheck source=supabase/staging/scripts/lib/project-guard.sh
source "$ROOT/supabase/staging/scripts/lib/project-guard.sh"

APP="$ROOT/supabase/staging/artifacts/schema_application.sql"
PLAT="$ROOT/supabase/staging/artifacts/schema_platform_custom.sql"
HARDEN="$ROOT/supabase/staging/scripts/full-clone/post-restore-hardening.sql"

scan_artifacts() {
  if [[ ! -f "$APP" || ! -f "$PLAT" ]]; then
    echo "error: missing schema artifacts — run export first" >&2
    exit 1
  fi
  echo "artifact scan: COPY/INSERT row data"
  if grep -E '^COPY |^\\\\copy |^INSERT INTO ' "$APP" "$PLAT"; then
    echo "error: artifacts contain row data" >&2
    exit 1
  fi
  echo "artifact scan: side-effect patterns (review output)"
  rg -n 'cron\.schedule|net\.http|tradetraxs\.com' "$APP" "$PLAT" || true
}

unset TRADETRAXS_PRODUCTION_DATABASE_URL TRADETRAXS_PRODUCTION_DB_PASSWORD

if [[ ! -s "$APP" ]]; then
  echo "Step 1/5: production schema export (interactive, direct host, read-only enforced)"
  "$ROOT/supabase/staging/scripts/run-production-export-interactive.sh"
else
  echo "Step 1/5: reuse existing artifacts"
fi

echo "Step 2/5: artifact inspection"
scan_artifacts

TS="$(date -u +%Y%m%dT%H%M%SZ)"
DEST="/tmp/tradetraxs-wp000b-$TS"
mkdir -p "$DEST"
cp "$APP" "$PLAT" "$ROOT/supabase/staging/artifacts/BASELINE_SNAPSHOT.json" "$DEST/" 2>/dev/null || cp "$APP" "$PLAT" "$DEST/"
echo "Copied artifacts → $DEST"

tradetraxs_load_staging_local_env
tradetraxs_assert_staging_env
export TRADETRAXS_ALLOWED_STAGING_PROJECT_REF="${TRADETRAXS_ALLOWED_STAGING_PROJECT_REF:-vasclfbyzwlhngbiwiaq}"

echo "Step 3/5: staging schema restore"
"$ROOT/supabase/staging/scripts/restore-staging-schema.sh"

echo "Step 4/5: post-restore hardening"
psql "$TRADETRAXS_STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 -f "$HARDEN"

echo "Step 5/5: baseline verification"
"$ROOT/supabase/staging/scripts/run-verify.sh" baseline

echo "WP-000B resume complete."