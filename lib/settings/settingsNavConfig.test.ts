import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  SETTINGS_V2_NAV_SECTIONS,
  getSettingsPanelMeta,
  settingsMainPanelUsesWideLayout,
  settingsMainPanelWidthClass,
  settingsMainPanelWidthTier,
  settingsGlobalHeaderTitleForTab,
} from "./settingsNavConfig.ts"

describe("SETTINGS_V2_NAV_SECTIONS", () => {
  it("includes every supported settings hash tab exactly once", () => {
    const panelIds = SETTINGS_V2_NAV_SECTIONS.flatMap((section) =>
      section.items
        .filter((item) => item.kind === "panel")
        .map((item) => item.id)
    )
    const expected = [
      "profile",
      "account",
      "privacy",
      "notifications",
      "appearance",
      "trading-accounts",
      "broker-integrations",
      "trading-analytics",
      "subscription",
      "affiliate",
      "vault",
      "story-archive",
      "support",
      "legal",
    ]
    assert.deepEqual([...panelIds].sort(), [...expected].sort())
  })

  it("labels trading analytics as Trading Rules", () => {
    const trading = SETTINGS_V2_NAV_SECTIONS.find((s) => s.id === "trading")
    const rules = trading?.items.find(
      (i) => i.kind === "panel" && i.id === "trading-analytics"
    )
    assert.equal(rules && rules.kind === "panel" ? rules.label : null, "Trading Rules")
  })

  it("orders Account section panels for desktop sidebar", () => {
    const account = SETTINGS_V2_NAV_SECTIONS.find((s) => s.id === "account")
    const ids =
      account?.items
        .filter((i) => i.kind === "panel")
        .map((i) => (i.kind === "panel" ? i.id : "")) ?? []
    assert.deepEqual(ids, [
      "account",
      "profile",
      "subscription",
      "privacy",
      "notifications",
      "appearance",
    ])
  })

  it("places Affiliate Dashboard below Story Archive in Personal", () => {
    const personal = SETTINGS_V2_NAV_SECTIONS.find((s) => s.id === "personal")
    const ids =
      personal?.items
        .filter((i) => i.kind === "panel")
        .map((i) => (i.kind === "panel" ? i.id : "")) ?? []
    assert.deepEqual(ids, ["vault", "story-archive", "affiliate"])
    const affiliate = personal?.items.find(
      (i) => i.kind === "panel" && i.id === "affiliate"
    )
    assert.equal(
      affiliate && affiliate.kind === "panel" ? affiliate.label : null,
      "Affiliate Dashboard"
    )
  })

  it("omits the legacy Membership nav category", () => {
    assert.equal(
      SETTINGS_V2_NAV_SECTIONS.some((s) => s.id === "membership"),
      false
    )
  })
})

describe("getSettingsPanelMeta", () => {
  it("returns metadata for each tab", () => {
    assert.equal(getSettingsPanelMeta("broker-integrations").label, "Broker Integrations")
  })
})

describe("settingsMainPanelUsesWideLayout", () => {
  it("widens broker and trading account panels", () => {
    assert.equal(settingsMainPanelUsesWideLayout("broker-integrations"), true)
    assert.equal(settingsMainPanelUsesWideLayout("profile"), true)
    assert.equal(settingsMainPanelUsesWideLayout("account"), false)
  })
})

describe("settingsMainPanelWidthTier", () => {
  it("assigns full width to broker and trading accounts", () => {
    assert.equal(settingsMainPanelWidthTier("broker-integrations"), "full")
    assert.equal(settingsMainPanelWidthTier("trading-accounts"), "full")
  })

  it("assigns wide to profile and privacy", () => {
    assert.equal(settingsMainPanelWidthTier("profile"), "wide")
    assert.equal(settingsMainPanelWidthTier("privacy"), "wide")
  })

  it("keeps account and appearance comfortable", () => {
    assert.equal(settingsMainPanelWidthTier("account"), "comfortable")
    assert.equal(settingsMainPanelWidthTier("appearance"), "comfortable")
  })
})

describe("settingsGlobalHeaderTitleForTab", () => {
  it("prefixes section titles with Settings", () => {
    assert.equal(settingsGlobalHeaderTitleForTab("profile"), "Settings - Profile")
    assert.equal(
      settingsGlobalHeaderTitleForTab("account"),
      "Settings - Account & Security"
    )
    assert.equal(
      settingsGlobalHeaderTitleForTab("appearance"),
      "Settings - Appearance"
    )
    assert.equal(
      settingsGlobalHeaderTitleForTab("affiliate"),
      "Settings - Affiliate Dashboard"
    )
  })
})

describe("settingsMainPanelWidthClass", () => {
  it("uses fluid main column for every tab", () => {
    assert.equal(settingsMainPanelWidthClass("account"), "tt-settings-v2-main--fluid")
    assert.equal(settingsMainPanelWidthClass("profile"), "tt-settings-v2-main--fluid")
    assert.equal(settingsMainPanelWidthClass("broker-integrations"), "tt-settings-v2-main--fluid")
  })
})