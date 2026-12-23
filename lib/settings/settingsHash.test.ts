import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  resolveSettingsFromHash,
  resolveSettingsTabFromHash,
} from "./settingsHash.ts"

describe("resolveSettingsFromHash", () => {
  it("resolves canonical panel hashes", () => {
    assert.equal(resolveSettingsFromHash("#profile").tab, "profile")
    assert.equal(resolveSettingsFromHash("#broker-integrations").tab, "broker-integrations")
    assert.equal(resolveSettingsFromHash("#trading-analytics").tab, "trading-analytics")
    assert.deepEqual(resolveSettingsFromHash("#trading-rules-rule-application"), {
      tab: "trading-analytics",
      focus: "trading-rules-rule-application",
    })
    assert.equal(resolveSettingsFromHash("#appearance").focus, null)
  })

  it("maps referrals to affiliate", () => {
    assert.deepEqual(resolveSettingsFromHash("#referrals"), {
      tab: "affiliate",
      focus: null,
    })
  })

  it("maps rules to trading rules (trading-analytics)", () => {
    assert.deepEqual(resolveSettingsFromHash("#rules"), {
      tab: "trading-analytics",
      focus: null,
    })
  })

  it("maps dashboard-risk and prop-firm to trading accounts", () => {
    assert.equal(resolveSettingsFromHash("#dashboard-risk").tab, "trading-accounts")
    assert.equal(resolveSettingsFromHash("#prop-firm").tab, "trading-accounts")
  })

  it("maps copy-trading hashes to trading accounts with focus", () => {
    assert.deepEqual(resolveSettingsFromHash("#copy-trading-groups"), {
      tab: "trading-accounts",
      focus: "copy-trading",
    })
    assert.deepEqual(resolveSettingsFromHash("#copy-trading-accounts"), {
      tab: "trading-accounts",
      focus: "copy-trading",
    })
  })

  it("maps broker aliases", () => {
    assert.equal(resolveSettingsFromHash("#brokers").tab, "broker-integrations")
    assert.equal(resolveSettingsFromHash("#integrations").tab, "broker-integrations")
  })

  it("maps help to support panel", () => {
    assert.equal(resolveSettingsFromHash("#help").tab, "support")
  })

  it("returns null tab for unknown hash", () => {
    assert.deepEqual(resolveSettingsFromHash("#unknown"), {
      tab: null,
      focus: null,
    })
  })

  it("resolveSettingsTabFromHash matches tab from full resolver", () => {
    assert.equal(resolveSettingsTabFromHash("#rules"), "trading-analytics")
    assert.equal(
      resolveSettingsTabFromHash("#copy-trading-groups"),
      "trading-accounts"
    )
  })
})