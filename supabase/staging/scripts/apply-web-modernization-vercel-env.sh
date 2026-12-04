#!/usr/bin/env bash
# WP-000D.1 — branch-scoped Vercel env for `web-modernization` (reads supabase/staging/.env.local).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
ENV_FILE="$ROOT/supabase/staging/.env.local"
BRANCH="web-modernization"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "error: missing $ENV_FILE" >&2
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

required=(
  NEXT_PUBLIC_SUPABASE_URL
  NEXT_PUBLIC_SUPABASE_ANON_KEY
  SUPABASE_SERVICE_ROLE_KEY
)
for k in "${required[@]}"; do
  if [[ -z "${!k:-}" ]]; then
    echo "error: $k not set in $ENV_FILE" >&2
    exit 1
  fi
done

cd "$ROOT"

add_env() {
  local name="$1"
  local value="$2"
  local sensitive="${3:-yes}"
  local extra=()
  if [[ "$sensitive" == "yes" ]]; then
    extra+=(--sensitive)
  else
    extra+=(--no-sensitive)
  fi
  printf '%s' "$value" | vercel env add "$name" preview "${extra[@]}" --git-branch "$BRANCH" --force -y
}

add_env NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF "vasclfbyzwlhngbiwiaq" no
add_env TRADETRAXS_BLOCK_PRODUCTION_SUPABASE "1" no
add_env TRADETRAXS_STAGING_EXTERNAL_INTEGRATIONS "disabled" no
add_env NEXT_PUBLIC_SUPABASE_URL "$NEXT_PUBLIC_SUPABASE_URL" no
add_env NEXT_PUBLIC_SUPABASE_ANON_KEY "$NEXT_PUBLIC_SUPABASE_ANON_KEY" yes
add_env SUPABASE_SERVICE_ROLE_KEY "$SUPABASE_SERVICE_ROLE_KEY" yes

echo "ok: branch env applied for $BRANCH (preview target only)"