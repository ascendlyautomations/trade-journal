#!/usr/bin/env bash
# Updates Mac LAN IP for physical iPhone → local Next.js without editing Swift source.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
LAN_FILE="${REPO_ROOT}/native-ios/TradeTraxs/TradeTraxs/Config/Development.lan"

IP="${1:-}"
if [[ -z "$IP" ]]; then
  IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)"
fi
if [[ -z "$IP" ]]; then
  echo "usage: $0 <lan-ipv4>" >&2
  echo "example: $0 192.168.4.24" >&2
  exit 1
fi

mkdir -p "$(dirname "$LAN_FILE")"
printf '%s\n' "$IP" > "$LAN_FILE"
export LAN_IP_OVERRIDE="$IP"
"${REPO_ROOT}/native-ios/TradeTraxs/Scripts/sync-development-secrets.sh"
echo "Updated development BFF to http://${IP}:3000 — rebuild the Debug app in Xcode."