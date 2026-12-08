#!/usr/bin/env bash
# Writes Secrets.development.plist (staging Supabase + LAN Next.js BFF). Never prints keys.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
CONFIG_DIR="${REPO_ROOT}/native-ios/TradeTraxs/TradeTraxs/Config"
ENV_FILE="${REPO_ROOT}/.env.local"
LAN_FILE="${CONFIG_DIR}/Development.lan"
DEST="${CONFIG_DIR}/Secrets.development.plist"
PROD_DEST="${CONFIG_DIR}/Secrets.production.plist"
LEGACY="${CONFIG_DIR}/Secrets.plist"

read_env() {
  local key="$1"
  local file="$2"
  [[ -f "$file" ]] || return 1
  local line
  line="$(grep -E "^${key}=" "$file" | tail -1 || true)"
  [[ -n "$line" ]] || return 1
  local val="${line#*=}"
  val="${val%$'\r'}"
  val="${val#\"}"; val="${val%\"}"
  val="${val#\'}"; val="${val%\'}"
  printf '%s' "$val"
}

migrate_legacy_production_secrets() {
  [[ -f "$LEGACY" ]] || return 0
  if [[ -f "$PROD_DEST" ]]; then
    echo "note: Secrets.production.plist already exists; leaving legacy Secrets.plist in place (remove manually if duplicate)." >&2
    return 0
  fi
  if grep -q "fobudrkniacatvilbofw" "$LEGACY" 2>/dev/null; then
    cp "$LEGACY" "$PROD_DEST"
    echo "migrated: Secrets.plist → Secrets.production.plist (production)." >&2
    rm -f "$LEGACY"
    echo "removed: Secrets.plist (use Secrets.development.plist for Debug)." >&2
  fi
}

resolve_lan_ip() {
  if [[ -n "${1:-}" ]]; then
    echo "$1"
    return
  fi
  if [[ -f "$LAN_FILE" ]]; then
    tr -d '[:space:]' < "$LAN_FILE"
    return
  fi
  ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true
}

migrate_legacy_production_secrets

SUPABASE_URL="$(read_env NEXT_PUBLIC_SUPABASE_URL "$ENV_FILE" || true)"
ANON_KEY="$(read_env NEXT_PUBLIC_SUPABASE_ANON_KEY "$ENV_FILE" || true)"

if [[ -z "$SUPABASE_URL" || -z "$ANON_KEY" ]]; then
  echo "error: .env.local must define NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (staging)." >&2
  exit 1
fi

if ! grep -q "vasclfbyzwlhngbiwiaq" <<<"$SUPABASE_URL"; then
  echo "error: NEXT_PUBLIC_SUPABASE_URL must be the staging project (vasclfbyzwlhngbiwiaq)." >&2
  exit 1
fi

LAN_IP="$(resolve_lan_ip "${LAN_IP_OVERRIDE:-}")"
if [[ -z "$LAN_IP" ]]; then
  echo "error: could not detect LAN IP. Run: ./native-ios/TradeTraxs/Scripts/update-development-lan.sh <your-mac-ip>" >&2
  exit 1
fi

API_BASE_URL="http://${LAN_IP}:3000"

python3 <<PY
import plistlib
from pathlib import Path

Path("${DEST}").write_bytes(
    plistlib.dumps(
        {
            "SUPABASE_URL": "${SUPABASE_URL}",
            "SUPABASE_ANON_KEY": "${ANON_KEY}",
            "API_BASE_URL": "${API_BASE_URL}",
        }
    )
)
PY

echo "wrote: Secrets.development.plist (staging Supabase + API ${API_BASE_URL})"
echo "LAN IP stored in: Development.lan (${LAN_IP})"