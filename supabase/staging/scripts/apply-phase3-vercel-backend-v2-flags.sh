#!/usr/bin/env bash
# Phase 3 — enable Backend V2 ladder on Vercel preview branch `web-modernization` only.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
BRANCH="web-modernization"
FLAGS_FILE="$ROOT/supabase/staging/phase3-backend-v2-flags.env.example"

cd "$ROOT"

add_flag() {
  local name="$1"
  local value="$2"
  printf '%s' "$value" | vercel env add "$name" preview --no-sensitive --git-branch "$BRANCH" --force -y
}

while IFS= read -r line || [[ -n "$line" ]]; do
  line="${line%%#*}"
  line="$(echo "$line" | tr -d '[:space:]')"
  [[ -z "$line" || "$line" != NEXT_PUBLIC_BACKEND_V2_* ]] && continue
  name="${line%%=*}"
  value="${line#*=}"
  [[ -z "$value" ]] && value="1"
  echo "flag: $name=$value (preview/$BRANCH)"
  add_flag "$name" "$value"
done < "$FLAGS_FILE"

# Explicit OFF (parity with phase3 ladder; no forward-migration flags)
for name in NEXT_PUBLIC_BACKEND_V2_FEED_ROTATING_RANK NEXT_PUBLIC_BACKEND_V2_PROFILE_INSIGHTS NEXT_PUBLIC_BACKEND_V2_ROOM_PRESENCE NEXT_PUBLIC_BACKEND_V2_SETTINGS; do
  echo "flag: $name=0 (preview/$BRANCH)"
  add_flag "$name" "0"
done

echo "ok: Phase 3 Backend V2 flags applied for preview/$BRANCH"