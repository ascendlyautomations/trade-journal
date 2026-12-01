/** Settings Support & Legal destination inventory (presentation only). */

export type SettingsSupportActionId =
  | "help-center"
  | "contact-support"
  | "feedback"
  | "bug-report"
  | "whats-new"
  | "leave-review"
  | "withdrawals"
  | "prop-firm-expenses"

export type SettingsSupportDestination =
  | {
      id: SettingsSupportActionId
      title: string
      description: string
      kind: "link"
      href: string
      newTab?: boolean
    }
  | {
      id: SettingsSupportActionId
      title: string
      description: string
      kind: "action"
      action: "bug-report" | "review"
    }

export const SETTINGS_SUPPORT_DESTINATIONS: SettingsSupportDestination[] = [
  {
    id: "help-center",
    title: "Help center",
    description: "Browse help topics and common questions.",
    kind: "link",
    href: "/help",
  },
  {
    id: "contact-support",
    title: "Contact support",
    description: "Reach the support team about account or product issues.",
    kind: "link",
    href: "/support",
  },
  {
    id: "feedback",
    title: "Product feedback",
    description: "Share what works well and what we should improve.",
    kind: "link",
    href: "/feedback",
  },
  {
    id: "bug-report",
    title: "Report a bug",
    description: "Send a bug report with optional screenshot (no passwords or broker credentials).",
    kind: "action",
    action: "bug-report",
  },
  {
    id: "whats-new",
    title: "What's new",
    description: "See recent product updates and release notes.",
    kind: "link",
    href: "/whats-new",
  },
  {
    id: "leave-review",
    title: "Leave a review",
    description: "Rate TradeTraxs when you have a moment.",
    kind: "action",
    action: "review",
  },
  {
    id: "withdrawals",
    title: "Withdrawal history",
    description: "Journal payouts and withdrawal ledger (not affiliate payouts).",
    kind: "link",
    href: "/withdrawals",
  },
  {
    id: "prop-firm-expenses",
    title: "Expense tracker",
    description: "Prop firm fees, business costs, and trading tools.",
    kind: "link",
    href: "/prop-firm-expenses",
  },
]

export type SettingsLegalDocumentId =
  | "terms"
  | "privacy-policy"
  | "community-guidelines"
  | "refund-policy"
  | "affiliate-terms"

export type SettingsLegalDestination = {
  id: SettingsLegalDocumentId
  title: string
  description: string
  href: string
  newTab?: boolean
}

export const SETTINGS_LEGAL_DESTINATIONS: SettingsLegalDestination[] = [
  {
    id: "terms",
    title: "Terms & Conditions",
    description: "TradeTraxs terms of service.",
    href: "/terms",
    newTab: true,
  },
  {
    id: "privacy-policy",
    title: "Privacy Policy",
    description: "How we collect and use your data.",
    href: "/privacy",
    newTab: true,
  },
  {
    id: "community-guidelines",
    title: "Community Guidelines",
    description: "Rules for community content and behavior.",
    href: "/community-guidelines",
    newTab: true,
  },
  {
    id: "refund-policy",
    title: "Refund Policy",
    description: "Subscription refund terms.",
    href: "/refund-policy",
    newTab: true,
  },
  {
    id: "affiliate-terms",
    title: "Affiliate Terms",
    description: "Affiliate program terms and conditions.",
    href: "/affiliate-terms",
    newTab: true,
  },
]