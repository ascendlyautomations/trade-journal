import type { SettingsTabId } from "@/lib/settings/settingsHash"

export type SettingsNavPanelItem = {
  kind: "panel"
  id: SettingsTabId
  label: string
  description: string
}

export type SettingsNavLinkItem = {
  kind: "link"
  id: string
  label: string
  href: string
  description?: string
  newTab?: boolean
}

export type SettingsNavReviewItem = {
  kind: "review"
  id: "review"
  label: string
}

export type SettingsNavItem =
  | SettingsNavPanelItem
  | SettingsNavLinkItem
  | SettingsNavReviewItem

export type SettingsNavSection = {
  id: string
  title: string
  items: SettingsNavItem[]
}

const PANEL_META: Record<
  SettingsTabId,
  { label: string; description: string; notificationsLabel?: string }
> = {
  profile: {
    label: "Profile",
    description: "Public profile and trading style",
  },
  account: {
    label: "Account & Security",
    description: "Login, security, and data",
  },
  privacy: {
    label: "Privacy",
    description: "Profile visibility, blocks, and your reports",
  },
  notifications: {
    label: "Notifications",
    description: "Choose which alerts you receive",
    notificationsLabel: "Notification Preferences",
  },
  appearance: {
    label: "Appearance",
    description: "Dark, light, OG, or custom colors",
  },
  "trading-accounts": {
    label: "Trading Accounts",
    description: "Manage accounts, limits, and copy trading",
  },
  "broker-integrations": {
    label: "Broker Integrations",
    description: "Connect Tradovate or Rithmic to import trades",
  },
  "trading-analytics": {
    label: "Trading Rules",
    description: "Optional style, sessions, and personal limits",
  },
  subscription: {
    label: "Plan & Billing",
    description: "Plan, billing, and Pro access",
  },
  affiliate: {
    label: "Affiliate Program",
    description: "Referrals, links, and earnings",
  },
  vault: {
    label: "Vault",
    description: "Saved trades, posts, clips, and achievements",
  },
  "story-archive": {
    label: "Story Archive",
    description: "Your expired stories (private to you)",
  },
  support: {
    label: "Help & Support",
    description: "Help, feedback, bugs, and review",
  },
  legal: {
    label: "Legal",
    description: "Terms, privacy, and policies",
  },
}

/**
 * IMP-16B category → destination mapping (Option A workspace).
 * Preserves every supported hash tab plus external support links.
 */
export const SETTINGS_V2_NAV_SECTIONS: SettingsNavSection[] = [
  {
    id: "account",
    title: "Account",
    items: [
      panel("profile"),
      panel("account"),
      panel("privacy"),
      panel("notifications"),
      panel("appearance"),
    ],
  },
  {
    id: "trading",
    title: "Trading",
    items: [
      panel("trading-accounts"),
      panel("broker-integrations"),
      panel("trading-analytics"),
    ],
  },
  {
    id: "membership",
    title: "Membership",
    items: [panel("subscription"), panel("affiliate")],
  },
  {
    id: "personal",
    title: "Personal",
    items: [panel("vault"), panel("story-archive")],
  },
  {
    id: "support",
    title: "Support",
    items: [panel("support")],
  },
  {
    id: "legal",
    title: "Legal",
    items: [panel("legal")],
  },
]

function panel(id: SettingsTabId): SettingsNavPanelItem {
  const meta = PANEL_META[id]
  return {
    kind: "panel",
    id,
    label: meta.label,
    description: meta.description,
  }
}

export function getSettingsPanelMeta(tab: SettingsTabId): SettingsNavPanelItem {
  return panel(tab)
}

/** Desktop / mobile app chrome: `Settings - Profile`, etc. */
export function settingsGlobalHeaderTitleForTab(tab: SettingsTabId): string {
  return `Settings - ${settingsSectionTitleForTab(tab)}`
}

export function settingsSectionTitleForTab(tab: SettingsTabId): string {
  if (tab === "notifications") {
    return (
      PANEL_META.notifications.notificationsLabel ??
      PANEL_META.notifications.label
    )
  }
  return PANEL_META[tab].label
}

export function settingsSectionDescriptionForTab(tab: SettingsTabId): string {
  if (tab === "notifications") {
    return "Choose which notifications you'd like to receive across TradeTraxs."
  }
  return PANEL_META[tab].description
}

export type SettingsMainWidthTier = "comfortable" | "wide" | "full"

/** Responsive main-column width for settings content (nav unchanged). */
export function settingsMainPanelWidthTier(
  tab: SettingsTabId
): SettingsMainWidthTier {
  switch (tab) {
    case "broker-integrations":
    case "trading-accounts":
      return "full"
    case "profile":
    case "privacy":
    case "notifications":
    case "trading-analytics":
    case "subscription":
    case "affiliate":
    case "vault":
    case "story-archive":
      return "wide"
    default:
      return "comfortable"
  }
}

/** @deprecated Use `settingsMainPanelWidthTier` — true when not comfortable-only. */
export function settingsMainPanelUsesWideLayout(tab: SettingsTabId): boolean {
  return settingsMainPanelWidthTier(tab) !== "comfortable"
}

export function settingsMainPanelWidthClass(_tab: SettingsTabId): string {
  return "tt-settings-v2-main--fluid"
}