import type { PayoutHistoryAccount, PayoutHistoryItem } from "./payoutHistory.ts"
import type { PropFirmExpenseAccountOption, PropFirmExpenseRecord } from "./propFirmExpenses.ts"
import { decimalToCents } from "./propFirmExpenses.ts"
import type { TrackerIncomeRecord } from "./trackerIncome.ts"
import { getLocalTodayDateInputValue } from "./tradeDateValidation.ts"

const DEMO_USER = "demo-expense-tracker"

export type DemoExpenseTrackerBundle = {
  expenses: PropFirmExpenseRecord[]
  income: TrackerIncomeRecord[]
  accounts: PropFirmExpenseAccountOption[]
  accountsById: Record<string, PayoutHistoryAccount>
  payoutItems: PayoutHistoryItem[]
  assignments: Record<string, string>
  categories: string[]
  reservePercent: number
}

function shiftMonth(isoDay: string, monthDelta: number): string {
  const [y, m, d] = isoDay.split("-").map(Number)
  const date = new Date(Date.UTC(y, m - 1 + monthDelta, d, 12))
  const ny = date.getUTCFullYear()
  const nm = String(date.getUTCMonth() + 1).padStart(2, "0")
  const nd = String(date.getUTCDate()).padStart(2, "0")
  return `${ny}-${nm}-${nd}`
}

function expense(
  partial: Partial<PropFirmExpenseRecord> & Pick<PropFirmExpenseRecord, "id" | "datePaid" | "totalCostCents">
): PropFirmExpenseRecord {
  return {
    userId: DEMO_USER,
    propFirmName: "Apex",
    expenseType: "evaluation_purchase",
    costPerAccountCents: partial.totalCostCents,
    quantity: 1,
    paymentLabel: "Card",
    notes: null,
    accountId: "demo.expense.apex.eval",
    source: "manual",
    trackerKind: "prop_firm",
    projectLabel: null,
    customCategory: null,
    recurrence: null,
    seriesId: partial.id,
    ...partial,
  }
}

function payout(
  id: string,
  amount: number,
  payoutDate: string,
  accountId: string
): PayoutHistoryItem {
  return {
    id,
    amount,
    dateMs: Date.parse(`${payoutDate}T12:00:00.000Z`),
    payoutDate,
    accountId,
    ledgerEntryId: null,
    source: "achievementProp",
    note: "Prop firm payout",
    imageUrl: null,
    cycle: null,
    isEditable: false,
  }
}

/** TraxsPro Expense Tracker preview book — isolated from Supabase (mirrors iOS DemoExpenseTrackerDataset). */
export function buildDemoExpenseTrackerBundle(
  today = getLocalTodayDateInputValue()
): DemoExpenseTrackerBundle {
  const accounts: PropFirmExpenseAccountOption[] = [
    { id: "demo.expense.apex.eval", name: "Apex 50K Eval" },
    { id: "demo.expense.topstep.funded", name: "Topstep 50K Funded" },
    { id: "demo.expense.alpha.funded", name: "Alpha 50K Funded" },
  ]
  const accountsById: Record<string, PayoutHistoryAccount> = {
    "demo.expense.apex.eval": { id: "demo.expense.apex.eval", name: "Apex 50K Eval", mode: "evaluation" },
    "demo.expense.topstep.funded": {
      id: "demo.expense.topstep.funded",
      name: "Topstep 50K Funded",
      mode: "funded",
    },
    "demo.expense.alpha.funded": {
      id: "demo.expense.alpha.funded",
      name: "Alpha 50K Funded",
      mode: "funded",
    },
  }

  const expenses: PropFirmExpenseRecord[] = []
  for (let month = 5; month >= 0; month -= 1) {
    const day = shiftMonth(today, -month)
    const firms = [
      { name: "Apex", cents: 16700, account: "demo.expense.apex.eval" },
      { name: "Topstep", cents: 14900, account: "demo.expense.topstep.funded" },
      { name: "Alpha Futures", cents: 9900, account: "demo.expense.alpha.funded" },
    ] as const
    const firm = firms[month % firms.length]!
    expenses.push(
      expense({
        id: `demo-eval-${month}`,
        propFirmName: firm.name,
        totalCostCents: firm.cents,
        costPerAccountCents: firm.cents,
        datePaid: day,
        accountId: firm.account,
        notes: `${firm.name} evaluation`,
      })
    )
  }

  expenses.push(
    expense({
      id: "demo-reset-apex",
      propFirmName: "Apex",
      expenseType: "reset_fee",
      totalCostCents: 8500,
      costPerAccountCents: 8500,
      datePaid: shiftMonth(today, -4),
      notes: "Evaluation reset",
    }),
    expense({
      id: "demo-activation-alpha",
      propFirmName: "Alpha Futures",
      expenseType: "activation_fee",
      totalCostCents: 14900,
      costPerAccountCents: 14900,
      datePaid: shiftMonth(today, -3),
      accountId: "demo.expense.alpha.funded",
    }),
    expense({
      id: "demo-tools",
      propFirmName: "TradeTraxs",
      trackerKind: "trading_tools",
      expenseType: "other",
      customCategory: "Level 2 data",
      totalCostCents: 7900,
      costPerAccountCents: 7900,
      datePaid: shiftMonth(today, -1),
      accountId: null,
    })
  )

  const income: TrackerIncomeRecord[] = [
    {
      id: "demo-income-coaching",
      userId: DEMO_USER,
      incomeKind: "business",
      name: "Coaching retainer",
      projectLabel: "TradeTraxs",
      amountCents: 45000,
      dateReceived: shiftMonth(today, -2),
      paymentLabel: "ACH",
      notes: null,
      recurrence: null,
      seriesId: "demo-income-coaching",
      source: "recorded",
      href: null,
    },
  ]

  const payoutItems: PayoutHistoryItem[] = [
    payout("demo-payout-1", 1250, shiftMonth(today, -2), "demo.expense.topstep.funded"),
    payout("demo-payout-2", 2100, shiftMonth(today, -1), "demo.expense.alpha.funded"),
    payout("demo-payout-3", 875, shiftMonth(today, -3), "demo.expense.apex.eval"),
  ]

  const assignments: Record<string, string> = {
    "demo-payout-1": "Topstep",
    "demo-payout-2": "Alpha Futures",
    "demo-payout-3": "Apex",
  }

  return {
    expenses,
    income,
    accounts,
    accountsById,
    payoutItems,
    assignments,
    categories: ["Level 2 data", "News feed"],
    reservePercent: 25,
  }
}

export function demoOverviewPayouts(bundle: DemoExpenseTrackerBundle) {
  return bundle.payoutItems.map((item) => ({
    payoutDate: item.payoutDate ?? "",
    accountId: item.accountId,
    amountCents: decimalToCents(String(item.amount)),
    assignedFirmName: bundle.assignments[item.id] ?? null,
    accountName: bundle.accountsById[item.accountId]?.name ?? null,
  }))
}