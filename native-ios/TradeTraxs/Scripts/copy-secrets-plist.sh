#!/bin/bash
# Copies lane-specific client configuration into the app bundle as Secrets.plist.
# Debug → Secrets.development.plist (staging Supabase + LAN BFF)
# Release → Secrets.production.plist (production Supabase + www BFF)
set -euo pipefail

CONFIG_DIR="${SRCROOT}/TradeTraxs/Config"
DEST="${TARGET_BUILD_DIR}/${UNLOCALIZED_RESOURCES_FOLDER_PATH}/Secrets.plist"

mkdir -p "$(dirname "${DEST}")"

copy_plist() {
    local source_path="$1"
    if [[ -f "${source_path}" ]]; then
        cp "${source_path}" "${DEST}"
        return 0
    fi
    return 1
}

if [[ "${CONFIGURATION}" == "Release" ]]; then
    if copy_plist "${CONFIG_DIR}/Secrets.production.plist"; then
        exit 0
    fi
    if copy_plist "${CONFIG_DIR}/Secrets.plist"; then
        echo "warning: Release used legacy Secrets.plist — migrate to Secrets.production.plist." >&2
        exit 0
    fi
    if [[ -n "${SUPABASE_URL:-}" && -n "${SUPABASE_ANON_KEY:-}" ]]; then
        api_base_url="${API_BASE_URL:-https://www.tradetraxs.com}"
        cat > "${DEST}" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>SUPABASE_URL</key>
	<string>${SUPABASE_URL}</string>
	<key>SUPABASE_ANON_KEY</key>
	<string>${SUPABASE_ANON_KEY}</string>
	<key>API_BASE_URL</key>
	<string>${api_base_url}</string>
</dict>
</plist>
EOF
        exit 0
    fi
    echo "error: Release build is missing production client configuration." >&2
    echo "Provide TradeTraxs/Config/Secrets.production.plist (see docs/development/local-staging-environment.md)." >&2
    exit 1
fi

# Debug / non-Release
if copy_plist "${CONFIG_DIR}/Secrets.development.plist"; then
    exit 0
fi

echo "error: Debug build requires TradeTraxs/Config/Secrets.development.plist." >&2
echo "Run: ./native-ios/TradeTraxs/Scripts/sync-development-secrets.sh from repo root." >&2
exit 1