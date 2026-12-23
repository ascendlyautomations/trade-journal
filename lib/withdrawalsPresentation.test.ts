import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { JOURNAL_WITHDRAWAL_ROUTE } from "./settings/affiliateSettingsPresentation.ts"
import type { PayoutHistoryItem } from "./payoutHistory.ts"
import {
  accountIdFromWithdrawalsAccountFilter,
  buildCumulativeWithdrawalChartPoints,
  buildWithdrawalsAccountFilterOptions,
  filterPayoutHistoryByAccountFilter,
  filterPayoutHistoryBySelectedDate,
  filterPayoutHistoryByTimeframe,
  groupWithdrawalsByDateKey,
  payoutHistoryItemDateKey,
} from "./withdrawalsPresentation.ts"

function item(
  partial: Partial<PayoutHistoryItem> & Pick<PayoutHistoryItem, "id" | "amount">
): PayoutHistoryItem {
  return {
    dateMs: Date.parse("2024-06-15T12:00:00.000Z"),
    payoutDate: "2024-06-15",
    accountId: "acct-1",
    ledgerEntryId: null,
    source: "liveLedger",
    note: null,
    imageUrl: null,
    cycle: null,
    isEditable: true,
    ...partial,
  }
}

describe("withdrawalsPresentation", () => {
  it("parses account id from filter token", () => {
    assert.equal(accountIdFromWithdrawalsAccountFilter("all"), null)
    assert.equal(accountIdFromWithdrawalsAccountFilter("mode|live|acct-9"), "acct-9")
  })

  it("filters history by payout date timeframe", () => {
    const rows = [
      item({ id: "old", amount: 10, payoutDate: "2024-01-01" }),
      item({ id: "new", amount: 20, payoutDate: "2024-06-15" }),
    ]
  const june = filterPayoutHistoryByTimeframe(rows, {
      timeFilter: "monthly",
      customRangeStart: "",
      customRangeEnd: "",
      now: new Date("2024-06-20T12:00:00.000Z"),
    })
    assert.equal(june.length, 1)
    assert.equal(june[0]!.id, "new")

    const all = filterPayoutHistoryByTimeframe(rows, {
      timeFilter: "all",
      customRangeStart: "",
      customRangeEnd: "",
    })
    assert.equal(all.length, 2)
  })

  it("filters history by account and selected date consistently", () => {
    const rows = [
      item({ id: "a", amount: 100, accountId: "acct-1", payoutDate: "2024-06-15" }),
      item({ id: "b", amount: 200, accountId: "acct-2", payoutDate: "2024-06-16" }),
    ]
    const byAccount = filterPayoutHistoryByAccountFilter(rows, "mode|live|acct-1")
    assert.equal(byAccount.length, 1)
    assert.equal(byAccount[0]!.amount, 100)

    const byDate = filterPayoutHistoryBySelectedDate(rows, "2024-06-16")
    assert.equal(byDate.length, 1)
    assert.equal(byDate[0]!.id, "b")
  })

  it("builds cumulative chart points with baseline", () => {
    const points = buildCumulativeWithdrawalChartPoints([
      item({ id: "a", amount: 50, dateMs: Date.parse("2024-01-10T12:00:00.000Z"), payoutDate: "2024-01-10" }),
      item({ id: "b", amount: 25, dateMs: Date.parse("2024-02-01T12:00:00.000Z"), payoutDate: "2024-02-01" }),
    ])
    assert.ok(points.length >= 3)
    const last = points[points.length - 1]!
    assert.equal(last.cumulative, 75)
    assert.equal(last.stepAmount, 25)
  })

  it("groups withdrawals by payout date key", () => {
    const map = groupWithdrawalsByDateKey([
      item({ id: "a", amount: 10, payoutDate: "2024-03-01" }),
      item({ id: "b", amount: 15, payoutDate: "2024-03-01" }),
    ])
    const entry = map.get("2024-03-01")
    assert.ok(entry)
    assert.equal(entry.total, 25)
    assert.equal(entry.count, 2)
    assert.equal(payoutHistoryItemDateKey(item({ id: "c", amount: 1, payoutDate: "2024-03-01" })), "2024-03-01")
  })

  it("builds account filter options from payout history accounts", () => {
    const options = buildWithdrawalsAccountFilterOptions([
      { id: "1", name: "PA Account", mode: "live" },
    ])
    assert.ok(options.length > 0)
    assert.match(String(options[0]?.value ?? ""), /1/)
  })
})

describe("withdrawals route isolation", () => {
  it("keeps affiliate payouts on /payouts", () => {
    assert.equal(JOURNAL_WITHDRAWAL_ROUTE, "/withdrawals")
    assert.notEqual(JOURNAL_WITHDRAWAL_ROUTE, "/payouts")
  })
})