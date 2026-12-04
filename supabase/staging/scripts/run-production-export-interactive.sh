#!/usr/bin/env bash
# Prompt for production DB password; build session-pooler URL (Supabase-recommended for pg_dump on IPv4).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
# shellcheck source=supabase/staging/scripts/lib/project-guard.sh
source "$ROOT/supabase/staging/scripts/lib/project-guard.sh"

unset TRADETRAXS_ENV LOADTEST_ENV
unset TRADETRAXS_PRODUCTION_DATABASE_URL
set +o history 2>/dev/null || true
HISTCONTROL=ignoreboth

REF="${TRADETRAXS_PRODUCTION_PROJECT_REF}"

encode_component() {
  python3 -c 'import sys, urllib.parse; print(urllib.parse.quote(sys.stdin.read(), safe=""))'
}

TRADETRAXS_PRODUCTION_POOLER_HOST="${TRADETRAXS_PRODUCTION_POOLER_HOST:-aws-1-us-east-2.pooler.supabase.com}"

if [[ -z "${TRADETRAXS_PRODUCTION_DB_PASSWORD:-}" ]]; then
  if [[ ! -t 0 && ! -e /dev/tty ]]; then
    echo "error: run from an interactive terminal or set TRADETRAXS_PRODUCTION_DB_PASSWORD for this shell only" >&2
    exit 1
  fi
  PW=""
  if [[ -e /dev/tty ]]; then
    read -rs -p "Production database password (postgres.${REF}): " PW < /dev/tty
    echo < /dev/tty
  else
    read -rs -p "Production database password (postgres.${REF}): " PW
    echo
  fi
  trap 'unset PW' EXIT
else
  PW="${TRADETRAXS_PRODUCTION_DB_PASSWORD}"
  trap 'unset PW' EXIT
fi

ENC_PW="$(printf '%s' "$PW" | encode_component)"
unset PW
trap - EXIT

# Session pooler, port 5432 — not transaction mode (6543). Direct db.* is IPv6 and may be refused on IPv4-only networks.
export TRADETRAXS_PRODUCTION_DATABASE_URL="postgresql://postgres.${REF}:${ENC_PW}@${TRADETRAXS_PRODUCTION_POOLER_HOST}:5432/postgres?sslmode=require"
unset ENC_PW TRADETRAXS_PRODUCTION_DB_PASSWORD 2>/dev/null || true

exec "$ROOT/supabase/staging/scripts/export-production-schema.sh"