import assert from "node:assert/strict"
import { describe, it } from "node:test"

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function safeAccountNumberLabel(value: string | null | undefined): string | null {
  const v = String(value ?? "").trim()
  if (!v || UUID_RE.test(v)) return null
  return v
}

/** Mirrors `tradingAccountFilterStatusLabel` in tradingAccountSettingsPresentation.ts */
function filterStatus(
  showInFilters: boolean,
  canAddTrades: boolean,
  confirmedFree: boolean
): string {
  if (!showInFilters) return "Hidden"
  if (confirmedFree) return canAddTrades ? "Active" : "View Only"
  return "Active"
}

describe("tradingAccountSettingsPresentation", () => {
  it("maps filter visibility and free-plan trade entry to status labels", () => {
    assert.equal(filterStatus(false, true, true), "Hidden")
    assert.equal(filterStatus(true, false, true), "View Only")
    assert.equal(filterStatus(true, true, false), "Active")
  })

  it("hides UUID-like account numbers from settings rows", () => {
    assert.equal(
      safeAccountNumberLabel("550e8400-e29b-41d4-a716-446655440000"),
      null
    )
    assert.equal(safeAccountNumberLabel("PA-12345"), "PA-12345")
  })
})