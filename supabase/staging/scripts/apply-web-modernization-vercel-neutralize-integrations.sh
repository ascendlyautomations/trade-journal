#!/usr/bin/env bash
# WP-000D.2 — branch overrides neutralize inherited Preview integration credentials.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
BRANCH="web-modernization"
NEUTRAL="TRADETRAXS_STAGING_NEUTRALIZED"

cd "$ROOT"

# Preserve staging Supabase + guard vars (applied by apply-web-modernization-vercel-env.sh).
INTEGRATION_VARS=(
  STRIPE_SECRET_KEY STRIPE_WEBHOOK_SECRET STRIPE_TRIAL_DAYS
  STRIPE_PRICE_ID_MONTHLY STRIPE_PRICE_ID_YEARLY STRIPE_PRICE_ID_SIX_MONTH STRIPE_PRICE_ID_TEST
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
  OPENAI_API_KEY OPENAI_MODEL
  RESEND_API_KEY
  CRON_SECRET
  LIVEKIT_URL LIVEKIT_API_KEY LIVEKIT_API_SECRET LIVEKIT_OUTBOX_WEBHOOK_SECRET
  LIVEKIT_MAX_PARTICIPANTS LIVEKIT_TOKEN_TTL_SECONDS
  APNS_PRIVATE_KEY APNS_KEY_ID APNS_TEAM_ID APNS_BUNDLE_ID APNS_PRODUCTION
  TRADOVATE_CLIENT_ID TRADOVATE_CLIENT_SECRET TRADOVATE_OAUTH_REDIRECT_URI TRADOVATE_API_ENV
  TRADOVATE_HISTORICAL_PROBE TRADOVATE_ACQUISITION_TRACE
  RITHMIC_API_USER RITHMIC_API_PASSWORD RITHMIC_API_ENV RITHMIC_PHASE1_API_ENABLED RITHMIC_USER_CONNECT_ENABLED
  INTEGRATION_CREDENTIALS_ENCRYPTION_KEY
  APPLE_SIGN_IN_PRIVATE_KEY APPLE_SIGN_IN_KEY_ID
  APPLE_APP_STORE_PRIVATE_KEY APPLE_APP_STORE_KEY_ID APPLE_APP_STORE_ISSUER_ID APPLE_APP_APPLE_ID APPLE_BUNDLE_ID
  NEXT_PUBLIC_SENTRY_DSN
)

add_neutral() {
  local name="$1"
  local sensitive="${2:-yes}"
  local extra=()
  if [[ "$sensitive" == "yes" ]]; then
    extra+=(--sensitive)
  else
    extra+=(--no-sensitive)
  fi
  printf '%s' "$NEUTRAL" | vercel env add "$name" preview "${extra[@]}" --git-branch "$BRANCH" --force -y
}

for name in "${INTEGRATION_VARS[@]}"; do
  sensitive=yes
  case "$name" in
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY|NEXT_PUBLIC_SENTRY_DSN|APNS_*|STRIPE_TRIAL_DAYS|*_ENV|*_ENABLED|*_PROBE|*_TRACE)
      sensitive=no
      ;;
  esac
  echo "neutralize: $name (preview/$BRANCH)"
  add_neutral "$name" "$sensitive"
done

# Clear prod Backend V2 embed flags on branch (preview uses source defaults until PO approves).
BACKEND_V2=(
  NEXT_PUBLIC_BACKEND_V2_SESSION NEXT_PUBLIC_BACKEND_V2_DASHBOARD NEXT_PUBLIC_BACKEND_V2_FEED
  NEXT_PUBLIC_BACKEND_V2_MESSAGES NEXT_PUBLIC_BACKEND_V2_MESSAGE_THREADS NEXT_PUBLIC_BACKEND_V2_PROFILE
  NEXT_PUBLIC_BACKEND_V2_ROOMS NEXT_PUBLIC_BACKEND_V2_ROOM_PRESENCE NEXT_PUBLIC_BACKEND_V2_PROP_FIRM
)
for name in "${BACKEND_V2[@]}"; do
  printf '0' | vercel env add "$name" preview --no-sensitive --git-branch "$BRANCH" --force -y
done

echo "ok: integration env neutralized for preview/$BRANCH"