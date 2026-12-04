#!/usr/bin/env bash
# Local parser tests (no remote production).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
# shellcheck source=supabase/staging/scripts/lib/project-guard.sh
source "$ROOT/supabase/staging/scripts/lib/project-guard.sh"

_tradetraxs_selftest_ssl_client_parser

if ! tradetraxs_parse_psql_scalar_on $'on\nROLLBACK' | grep -qx on; then
  echo "error: scalar parser must ignore ROLLBACK tag" >&2
  exit 1
fi
if tradetraxs_parse_psql_scalar_on $'ROLLBACK' | grep -qx on; then
  echo "error: scalar parser false positive" >&2
  exit 1
fi

if command -v psql >/dev/null 2>&1; then
  if out="$(psql -X -qAt -d postgres -v ON_ERROR_STOP=1 \
    -c 'BEGIN READ ONLY;' \
    -c 'SHOW transaction_read_only;' \
    -c 'ROLLBACK;' 2>/dev/null)"; then
    txn="$(tradetraxs_parse_psql_scalar_on "$out")"
    if [[ "$txn" != "on" ]]; then
      echo "error: local postgres read-only probe expected on (got ${txn:-empty})" >&2
      exit 1
    fi
  fi
fi

printf 'ok: ssl client parser self-test\n'