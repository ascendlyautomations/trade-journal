/**
 * Settings deep-link / hash resolution (Web V2).
 * Canonical tab ids match URL hash segments without `#`.
 */

export type SettingsTabId =
  | "profile"
  | "affiliate"
  | "account"
  | "privacy"
  | "subscription"
  | "trading-accounts"
  | "broker-integrations"
  | "notifications"
  | "trading-analytics"
  | "appearance"
  | "vault"
  | "story-archive"
  | "support"
  | "legal"

/** Optional subsection focus after opening a tab (scroll target only). */
export type SettingsHashFocus = "copy-trading" | "trading-rules-rule-application" | null

export type SettingsHashResolution = {
  tab: SettingsTabId | null
  focus: SettingsHashFocus
}

const PANEL_IDS = new Set<SettingsTabId>([
  "profile",
  "affiliate",
  "account",
  "privacy",
  "subscription",
  "trading-accounts",
  "broker-integrations",
  "notifications",
  "trading-analytics",
  "appearance",
  "vault",
  "story-archive",
  "support",
  "legal",
])

export function isSettingsTabId(value: string): value is SettingsTabId {
  return PANEL_IDS.has(value as SettingsTabId)
}

/**
 * Resolves `window.location.hash` to a settings tab and optional focus.
 *
 * Legacy compatibility:
 * - `rules` → Trading Rules (`trading-analytics`); Scorecard uses `#trading-analytics` directly.
 * - `dashboard-risk`, `prop-firm` → Trading Accounts (native `SettingsRoute` parity).
 * - `copy-trading-groups`, `copy-trading-accounts` → Trading Accounts + copy-trading focus.
 */
export function resolveSettingsFromHash(hash: string): SettingsHashResolution {
  const requested = hash.replace("#", "").toLowerCase().trim()
  if (!requested) {
    return { tab: null, focus: null }
  }

  if (isSettingsTabId(requested)) {
    return { tab: requested, focus: null }
  }

  if (requested === "referrals") {
    return { tab: "affiliate", focus: null }
  }

  if (requested === "rules") {
    return { tab: "trading-analytics", focus: null }
  }

  if (requested === SETTINGS_TRADING_RULES_RULE_APPLICATION_SECTION_ID) {
    return { tab: "trading-analytics", focus: "trading-rules-rule-application" }
  }

  if (
    requested === "trading-accounts" ||
    requested === "dashboard-risk" ||
    requested === "prop-firm"
  ) {
    return { tab: "trading-accounts", focus: null }
  }

  if (requested === "copy-trading-groups" || requested === "copy-trading-accounts") {
    return { tab: "trading-accounts", focus: "copy-trading" }
  }

  if (
    requested === "broker-integrations" ||
    requested === "brokers" ||
    requested === "integrations"
  ) {
    return { tab: "broker-integrations", focus: null }
  }

  if (requested === "help") {
    return { tab: "support", focus: null }
  }

  return { tab: null, focus: null }
}

/** @deprecated Use resolveSettingsFromHash — tab only. */
export function resolveSettingsTabFromHash(hash: string): SettingsTabId | null {
  return resolveSettingsFromHash(hash).tab
}

export const SETTINGS_COPY_TRADING_SECTION_ID = "settings-copy-trading-section"

export const SETTINGS_TRADING_RULES_RULE_APPLICATION_SECTION_ID =
  "trading-rules-rule-application"