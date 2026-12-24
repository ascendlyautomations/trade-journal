/** Settings Support & Legal destination inventory (presentation only). */

import type { LucideIcon } from "lucide-react"
import {
  Bug,
  CircleHelp,
  Headset,
  MessageSquare,
  Sparkles,
  Star,
} from "lucide-react"

export type SettingsSupportActionId =
  | "help-center"
  | "contact-support"
  | "feedback"
  | "bug-report"
  | "whats-new"
  | "leave-review"

export type SettingsSupportDestination = {
  id: SettingsSupportActionId
  title: string
  description: string
  href: string
  newTab?: boolean
  icon: LucideIcon
}

export const SETTINGS_SUPPORT_DESTINATIONS: SettingsSupportDestination[] = [
  {
    id: "help-center",
    title: "Help center",
    description: "Browse help topics and common questions.",
    href: "/help",
    icon: CircleHelp,
  },
  {
    id: "contact-support",
    title: "Contact support",
    description: "Reach the support team about account or product issues.",
    href: "/support",
    icon: Headset,
  },
  {
    id: "feedback",
    title: "Product feedback",
    description: "Share what works well and what we should improve.",
    href: "/feedback",
    icon: MessageSquare,
  },
  {
    id: "bug-report",
    title: "Report a bug",
    description:
      "Send a bug report with optional screenshot (no passwords or broker credentials).",
    href: "/report-bug",
    icon: Bug,
  },
  {
    id: "whats-new",
    title: "What's new",
    description: "See recent product updates and release notes.",
    href: "/whats-new",
    icon: Sparkles,
  },
  {
    id: "leave-review",
    title: "Leave a review",
    description: "Rate TradeTraxs when you have a moment.",
    href: "/leave-review",
    icon: Star,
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