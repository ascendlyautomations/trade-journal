import assert from "node:assert/strict"
import test from "node:test"
import type { PayoutHistoryItem } from "@/lib/payoutHistory"
import { dashboardPayoutTotalFromHistory } from "@/lib/dashboardPayoutScope"

const item = (accountId: string, amount: number): PayoutHistoryItem => ({
  id: `ledger:${accountId}`,
  amount,
  dateMs: Date.parse("2026-11-01T12:00:00.000Z"),
  payoutDate: "2026-11-01",
  accountId,
  ledgerEntryId: "e1",
  source: "liveLedger",
  note: null,
  imageUrl: null,
  cycle: null,
  isEditable: true,
})

test("combined All Accounts excludes hidden-account payouts", () => {
  const hidden = "00000000-0000-4000-8000-000000000001"
  const visible = "00000000-0000-4000-8000-000000000002"
  const total = dashboardPayoutTotalFromHistory(
    [item(hidden, 500), item(visible, 200)],
    {
      accountFilter: "all",
      accountTypeFilter: "all",
      timeFilter: "all",
      selectedDate: "",
      customRangeStart: "",
      customRangeEnd: "",
      accountById: {
        [hidden]: {
          id: hidden,
          show_in_account_dropdowns: false,
        },
        [visible]: {
          id: visible,
          show_in_account_dropdowns: true,
        },
      },
    }
  )
  assert.equal(total, 200)
})

test("scoped account filter matches composite name|size|id keys", () => {
  const accountId = "00000000-0000-4000-8000-0000000000aa"
  const compositeKey = `Apex 50K Funded|50000|${accountId}`
  const total = dashboardPayoutTotalFromHistory([item(accountId, 350)], {
    accountFilter: compositeKey,
    accountTypeFilter: "all",
    timeFilter: "all",
    selectedDate: "",
    customRangeStart: "",
    customRangeEnd: "",
    accountById: {
      [accountId]: {
        id: accountId,
        show_in_account_dropdowns: true,
      },
    },
  })
  assert.equal(total, 350)
})