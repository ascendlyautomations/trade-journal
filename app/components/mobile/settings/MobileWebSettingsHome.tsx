"use client"

import Link from "next/link"
import {
  Bell,
  Building2,
  CircleHelp,
  CreditCard,
  FileText,
  Gift,
  Hand,
  Info,
  Link2,
  MessageSquareText,
  Palette,
  PlayCircle,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Star,
  UserRound,
  Wallet,
  ChevronRight,
  Hexagon,
  LogOut,
  type LucideIcon,
} from "lucide-react"
import { useState, type ReactNode } from "react"

export type MobileWebSettingsNavItem =
  | {
      kind: "panel"
      id: string
      label: string
    }
  | {
      kind: "link"
      id: string
      label: string
      href: string
      newTab?: boolean
    }
  | {
      kind: "review"
      id: "review"
      label: string
    }
  | {
      kind: "action"
      id: string
      label: string
    }

export type MobileWebSettingsSection = {
  id: string
  title: string
  items: MobileWebSettingsNavItem[]
}

const ICONS: Record<string, LucideIcon> = {
  account: UserRound,
  profile: UserRound,
  notifications: Bell,
  "trading-analytics": SlidersHorizontal,
  privacy: Hand,
  subscription: CreditCard,
  "trading-accounts": Wallet,
  "broker-integrations": Link2,
  withdrawals: Building2,
  "prop-firm-expenses": CreditCard,
  affiliate: Gift,
  vault: Hexagon,
  appearance: Palette,
  help: CircleHelp,
  feedback: MessageSquareText,
  "whats-new": Sparkles,
  review: Star,
  terms: FileText,
  "privacy-policy": FileText,
  "community-guidelines": FileText,
  "refund-policy": FileText,
  admin: Shield,
  walkthrough: PlayCircle,
  "create-account": UserRound,
  "exit-demo": LogOut,
  about: Info,
  support: CircleHelp,
  legal: FileText,
}

type MobileWebSettingsHomeProps = {
  sections: MobileWebSettingsSection[]
  isAdmin?: boolean
  isDemo?: boolean
  onSelectPanel: (id: string) => void
  onReview: () => void
  onWalkthrough?: () => void
  onCreateAccount?: () => void
  onExitDemo?: () => void
  onSignOut: () => void
}

function RowIcon({ id }: { id: string }) {
  const Icon = ICONS[id] ?? ChevronRight
  return <Icon className="h-5 w-5" strokeWidth={1.9} aria-hidden />
}

const NAV_ITEM = "tt-settings-v2-nav-item"
const NAV_ROW = "tt-settings-mobile-nav-row"

function SettingsRow({
  label,
  id,
  destructive,
  onClick,
}: {
  label: string
  id: string
  destructive?: boolean
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${NAV_ITEM} ${NAV_ROW}`}
    >
      <span
        className={`tt-settings-mobile-nav-row-icon${
          destructive ? " tt-settings-mobile-nav-row-icon--destructive" : ""
        }`}
      >
        <RowIcon id={id} />
      </span>
      <span
        className={`tt-settings-mobile-nav-row-label${
          destructive ? " tt-settings-mobile-nav-row-label--destructive" : ""
        }`}
      >
        {label}
      </span>
      <ChevronRight
        className="tt-settings-mobile-nav-row-chevron"
        aria-hidden
      />
    </button>
  )
}

export default function MobileWebSettingsHome({
  sections,
  isAdmin = false,
  isDemo = false,
  onSelectPanel,
  onReview,
  onWalkthrough,
  onCreateAccount,
  onExitDemo,
  onSignOut,
}: MobileWebSettingsHomeProps) {
  const [confirmLogout, setConfirmLogout] = useState(false)

  return (
    <div className="px-3 pb-6 pt-1">
      {isDemo ? (
        <SettingsGroup title="Demo Mode">
          <SettingsRow
            id="create-account"
            label="Create Account"
            onClick={onCreateAccount}
          />
          <SettingsRow
            id="exit-demo"
            label="Exit Demo"
            destructive
            onClick={onExitDemo}
          />
        </SettingsGroup>
      ) : null}

      {isAdmin && !isDemo ? (
        <SettingsGroup title="Internal">
          <Link href="/admin" className={`${NAV_ITEM} ${NAV_ROW}`}>
            <span className="tt-settings-mobile-nav-row-icon">
              <RowIcon id="admin" />
            </span>
            <span className="tt-settings-mobile-nav-row-label">Admin</span>
            <ChevronRight
              className="tt-settings-mobile-nav-row-chevron"
              aria-hidden
            />
          </Link>
        </SettingsGroup>
      ) : null}

      {sections.map((section) => (
        <SettingsGroup key={section.id} title={section.title}>
          {section.items.map((item) =>
            item.kind === "panel" ? (
              <SettingsRow
                key={item.id}
                id={item.id}
                label={item.id === "affiliate" ? "Affiliate" : item.label}
                onClick={() => onSelectPanel(item.id)}
              />
            ) : item.kind === "review" ? (
              <SettingsRow
                key={item.id}
                id={item.id}
                label="Leave a Rating"
                onClick={onReview}
              />
            ) : item.kind === "action" ? (
              <SettingsRow
                key={item.id}
                id={item.id}
                label={item.label}
                onClick={
                  item.id === "walkthrough" ? onWalkthrough : undefined
                }
              />
            ) : (
              <Link
                key={item.id}
                href={item.href}
                target={item.newTab ? "_blank" : undefined}
                rel={item.newTab ? "noopener noreferrer" : undefined}
                className={`${NAV_ITEM} ${NAV_ROW}`}
              >
                <span className="tt-settings-mobile-nav-row-icon">
                  <RowIcon id={item.id} />
                </span>
                <span className="tt-settings-mobile-nav-row-label">
                  {item.id === "withdrawals" ? "Payouts" : item.label}
                </span>
                <ChevronRight
                  className="tt-settings-mobile-nav-row-chevron"
                  aria-hidden
                />
              </Link>
            )
          )}
        </SettingsGroup>
      ))}

      {onWalkthrough ? (
        <SettingsGroup>
          <SettingsRow
            id="walkthrough"
            label="App Walkthrough"
            onClick={onWalkthrough}
          />
        </SettingsGroup>
      ) : null}

      {!isDemo ? (
        <SettingsGroup>
          {confirmLogout ? (
            <div className="tt-settings-mobile-nav-confirm-card">
              <p className="text-[15px] text-[color:var(--tt-text)]">
                Log out of TradeTraxs?
              </p>
              <div className="tt-settings-mobile-nav-confirm-actions">
                <button
                  type="button"
                  onClick={() => setConfirmLogout(false)}
                  className="tt-settings-mobile-nav-confirm-btn tt-settings-mobile-nav-confirm-btn--secondary"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="tt-settings-mobile-nav-confirm-btn tt-settings-mobile-nav-confirm-btn--destructive"
                >
                  Log Out
                </button>
              </div>
            </div>
          ) : (
            <SettingsRow
              id="exit-demo"
              label="Log Out"
              destructive
              onClick={() => setConfirmLogout(true)}
            />
          )}
        </SettingsGroup>
      ) : null}
    </div>
  )
}

function SettingsGroup({
  title,
  children,
}: {
  title?: string
  children: ReactNode
}) {
  return (
    <section className="tt-settings-mobile-nav-section">
      {title ? (
        <p className="tt-settings-v2-nav-category">{title}</p>
      ) : null}
      <div className="tt-settings-mobile-nav-stack">{children}</div>
    </section>
  )
}