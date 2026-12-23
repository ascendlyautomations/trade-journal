"use client"

import {
  SETTINGS_V2_NAV_SECTIONS,
  type SettingsNavItem,
} from "@/lib/settings/settingsNavConfig"
import type { SettingsTabId } from "@/lib/settings/settingsHash"

type SettingsV2DesktopNavProps = {
  activeTab: SettingsTabId
  isAdmin: boolean
  planLabel?: string | null
  onSelectPanel: (id: SettingsTabId) => void
  onReview: () => void
  onSignOut: () => void
}

function navItemClass(selected: boolean): string {
  return `tt-settings-v2-nav-item${selected ? " tt-settings-v2-nav-item--selected" : ""}`
}

export default function SettingsV2DesktopNav({
  activeTab,
  isAdmin,
  planLabel,
  onSelectPanel,
  onReview,
  onSignOut,
}: SettingsV2DesktopNavProps) {
  function renderItem(item: SettingsNavItem) {
    if (item.kind === "panel") {
      const selected = activeTab === item.id
      return (
        <button
          key={item.id}
          type="button"
          onClick={() => onSelectPanel(item.id)}
          aria-current={selected ? "page" : undefined}
          data-tt-tour-target={
            item.id === "broker-integrations"
              ? "settingsBroker"
              : item.id === "appearance"
                ? "settingsAppearance"
                : item.id === "trading-analytics"
                  ? "settingsTradingRules"
                  : undefined
          }
          className={navItemClass(selected)}
        >
          <span className="tt-settings-v2-nav-item-label">{item.label}</span>
          <span className="tt-settings-v2-nav-item-desc">{item.description}</span>
        </button>
      )
    }
    if (item.kind === "review") {
      return (
        <button
          key={item.id}
          type="button"
          onClick={onReview}
          className={navItemClass(false)}
        >
          <span className="tt-settings-v2-nav-item-label">{item.label}</span>
        </button>
      )
    }
    return (
      <a
        key={item.id}
        href={item.href}
        target={item.newTab ? "_blank" : undefined}
        rel={item.newTab ? "noopener noreferrer" : undefined}
        className={navItemClass(false)}
      >
        <span className="tt-settings-v2-nav-item-label">{item.label}</span>
        {item.description ? (
          <span className="tt-settings-v2-nav-item-desc">{item.description}</span>
        ) : null}
      </a>
    )
  }

  return (
    <nav className="tt-settings-v2-nav" aria-label="Settings">
      {isAdmin ? (
        <div className="tt-settings-v2-nav-group">
          <p className="tt-settings-v2-nav-category">Internal</p>
          <a href="/admin" className={navItemClass(false)}>
            <span className="tt-settings-v2-nav-item-label">Admin</span>
          </a>
        </div>
      ) : null}
      {SETTINGS_V2_NAV_SECTIONS.map((section) => (
        <div key={section.id} className="tt-settings-v2-nav-group">
          {section.id === "account" && planLabel ? (
            <p className="tt-settings-v2-nav-category tt-settings-v2-nav-category--with-plan">
              <span>{section.title}</span>
              <span className="tt-settings-v2-nav-category-sep" aria-hidden>
                |
              </span>
              <span className="tt-settings-v2-nav-plan">Plan: {planLabel}</span>
            </p>
          ) : (
            <p className="tt-settings-v2-nav-category">{section.title}</p>
          )}
          {section.items.map((item) => renderItem(item))}
        </div>
      ))}
      <button
        type="button"
        onClick={onSignOut}
        className="tt-settings-v2-sign-out"
      >
        Sign Out
      </button>
    </nav>
  )
}