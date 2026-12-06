#!/usr/bin/env bash
set -euo pipefail
STAGING_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_ROOT="$(cd "$STAGING_ROOT/../.." && pwd)"
# shellcheck source=supabase/staging/scripts/lib/project-guard.sh
source "$STAGING_ROOT/scripts/lib/project-guard.sh"
tradetraxs_load_staging_local_env
tradetraxs_assert_staging_env
tradetraxs_assert_staging_live_database "${TRADETRAXS_STAGING_DATABASE_URL:?}"
psql "$TRADETRAXS_STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 -f "$STAGING_ROOT/bootstrap/006_wp000e_staging_api_grants.sql"
# P2-001: re-apply trades column boundary after 006 blanket grants.
psql "$TRADETRAXS_STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 -f "$STAGING_ROOT/bootstrap/007_p2_001_staging_api_hardening.sql"