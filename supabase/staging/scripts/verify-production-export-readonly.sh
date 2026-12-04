#!/usr/bin/env bash
# Verify production export safety before pg_dump (session pooler or direct).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
# shellcheck source=supabase/staging/scripts/lib/project-guard.sh
source "$ROOT/supabase/staging/scripts/lib/project-guard.sh"

unset TRADETRAXS_ENV LOADTEST_ENV

if [[ -z "${TRADETRAXS_PRODUCTION_DATABASE_URL:-}" ]]; then
  echo "error: set TRADETRAXS_PRODUCTION_DATABASE_URL (session pooler :5432 recommended)" >&2
  exit 1
fi

URL_REF="$(tradetraxs_ref_from_url "$TRADETRAXS_PRODUCTION_DATABASE_URL")"
tradetraxs_assert_production_export_ref "$URL_REF"
tradetraxs_assert_export_connection_read_only "$TRADETRAXS_PRODUCTION_DATABASE_URL"
echo "Production export safety preflight: OK"