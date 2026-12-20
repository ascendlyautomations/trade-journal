"use client"

import { useRouter } from "next/navigation"
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import ExpenseTrackerChartsSection from "@/app/components/propFirmExpenses/ExpenseTrackerChartsSection"
import {
  ExpenseTrackerBreakdownSection,
  ExpenseTrackerPropFirmSection,
  ExpenseTrackerTaxSection,
} from "@/app/components/propFirmExpenses/ExpenseTrackerFinancialTools"
import ExpenseTrackerTransactionSection, {
  type ExpenseTrackerTxTab,
} from "@/app/components/propFirmExpenses/ExpenseTrackerTransactionSection"
import ExpenseTrackerV2Toolbar from "@/app/components/propFirmExpenses/ExpenseTrackerV2Toolbar"
import PropFirmExpenseEditorModal from "@/app/components/propFirmExpenses/PropFirmExpenseEditorModal"
import PropFirmExpenseTaxExportModal from "@/app/components/propFirmExpenses/PropFirmExpenseTaxExportModal"
import TrackerIncomeEditorModal from "@/app/components/propFirmExpenses/TrackerIncomeEditorModal"
import EntitlementStatusNotice from "@/app/components/monetization/EntitlementStatusNotice"
import TraxProFeaturePreviewCard from "@/app/components/monetization/TraxProFeaturePreviewCard"
import TraxProPreviewBanner from "@/app/components/monetization/TraxProPreviewBanner"
import { useTraxsProPreviewActive } from "@/lib/traxsProPreviewSession"
import { AUTH_PAGE_CONTAINER_CLASS } from "@/lib/authenticatedPageShell"
import {
  buildDemoExpenseTrackerBundle,
  demoOverviewPayouts,
} from "@/lib/demoExpenseTrackerDataset"
import {
  buildMonthlyIncomeExpenseSeries,
  expenseTrackerNetTone,
} from "@/lib/expenseTrackerPresentation"
import {
  createPropFirmExpense,
  decimalToCents,
  deletePropFirmExpense,
  expandPropFirmExpenses,
  filterPropFirmExpenses,
  formatCents,
  loadExpenseCategories,
  getPropFirmExpenseCacheGeneration,
  loadPropFirmExpenses,
  saveExpenseCategory,
  subscribePropFirmExpenseCache,
  summarizeExpenseTracker,
  updatePropFirmExpense,
  type PropFirmExpenseDraft,
  type PropFirmExpenseRecord,
} from "@/lib/propFirmExpenses"
import { FINANCIAL_INVALIDATION_EVENT } from "@/lib/backendV2/financialCacheInvalidation.ts"
import {
  DEFAULT_TAX_RESERVE_PERCENT,
  buildPropFirmYearOverview,
  formatTaxReservePercent,
  isTaxReservePreset,
  loadTaxReservePercent,
  saveTaxReservePercent,
} from "@/lib/propFirmExpenseOverview"
import {
  loadPropFirmPayoutAssignments,
  peekPropFirmPayoutAssignments,
  subscribePropFirmPayoutAssignments,
} from "@/lib/propFirmPayoutAssignments"
import {
  payoutCalendarDay,
  propFirmKey,
  taxYearPeriod,
} from "@/lib/propFirmExpenseTaxExport"
import { filterPropFirmTrackerPayouts } from "@/lib/payoutHistory"
import { supabase } from "@/lib/supabaseClient"
import { getLocalTodayDateInputValue } from "@/lib/tradeDateValidation"
import { useScrollPageTopOnMount } from "@/lib/useScrollPageTopOnMount"
import { useUserProfile } from "@/lib/useUserProfile"
import { useProGate } from "@/lib/useProGate"
import { useWithdrawalsHistory } from "@/lib/useWithdrawalsHistory"
import {
  createTrackerIncome,
  deleteTrackerIncome,
  expandTrackerIncome,
  incomeHistorySubtitle,
  loadTrackerIncome,
  summarizeMoneyTracker,
  trackerIncomeFromWithdrawals,
  updateTrackerIncome,
  type TrackerIncomeDraft,
  type TrackerIncomeRecord,
} from "@/lib/trackerIncome"
export default function PropFirmExpensesPageContent() {
  useScrollPageTopOnMount()
  const router = useRouter()
  const { user, profile, loading: profileLoading } = useUserProfile()
  const {
    restrictsPremiumFeatures,
    showsEntitlementVerification,
    presentFeature,
    entitlementStatus,
    refreshEntitlement,
  } = useProGate(profile)

  const restrictsExpenseTracker = restrictsPremiumFeatures
  const expensePreviewActive = useTraxsProPreviewActive("expenseTracker")
  const previewSampleOnly = restrictsExpenseTracker && expensePreviewActive

  const payouts = useWithdrawalsHistory(previewSampleOnly ? undefined : user?.id)
  const demoBundle = useMemo(() => buildDemoExpenseTrackerBundle(), [])

  const [expenses, setExpenses] = useState<PropFirmExpenseRecord[]>([])
  const [income, setIncome] = useState<TrackerIncomeRecord[]>([])
  const [incomeEditorOpen, setIncomeEditorOpen] = useState(false)
  const [editingIncome, setEditingIncome] = useState<TrackerIncomeRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [firm, setFirm] = useState("all")
  const [kind, setKind] = useState("all")
  const [project, setProject] = useState("all")
  const [category, setCategory] = useState("all")
  const [categories, setCategories] = useState<string[]>([])
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [editorOpen, setEditorOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [editing, setEditing] = useState<PropFirmExpenseRecord | null>(null)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const currentYear = Number(getLocalTodayDateInputValue().slice(0, 4))
  const [year, setYear] = useState(currentYear)
  const [reservePercent, setReservePercent] = useState(DEFAULT_TAX_RESERVE_PERCENT)
  const [reserveMode, setReserveMode] = useState<"preset" | "custom">("preset")
  const [customPercent, setCustomPercent] = useState("")
  const [reserveError, setReserveError] = useState<string | null>(null)
  const [assignments, setAssignments] = useState<Record<string, string>>({})
  const [txTab, setTxTab] = useState<ExpenseTrackerTxTab>("all")
  const reserveSaveTimer = useRef<number | null>(null)
  const didAutoPresentGate = useRef(false)
  const expenseCacheGeneration = useSyncExternalStore(
    subscribePropFirmExpenseCache,
    getPropFirmExpenseCacheGeneration,
    getPropFirmExpenseCacheGeneration
  )

  const applyPreviewSample = useCallback(() => {
    setExpenses(demoBundle.expenses)
    setIncome(demoBundle.income)
    setCategories(demoBundle.categories)
    setAssignments(demoBundle.assignments)
    setReservePercent(demoBundle.reservePercent)
    setReserveMode("preset")
    setError(null)
    setLoading(false)
  }, [demoBundle])

  const reload = useCallback(
    async (force = false) => {
      if (previewSampleOnly) {
        applyPreviewSample()
        return
      }
      if (!user?.id) {
        setExpenses([])
        setLoading(false)
        return
      }
      setLoading(true)
      const [result, percent, payoutFirms, savedCategories, incomeResult] = await Promise.all([
        loadPropFirmExpenses(supabase, user.id, { force }),
        loadTaxReservePercent(supabase, user.id, { force }),
        loadPropFirmPayoutAssignments(supabase, user.id, { force }),
        loadExpenseCategories(supabase, user.id),
        loadTrackerIncome(supabase, user.id, { force }),
      ])
      setExpenses(result.expenses)
      setIncome(incomeResult.income)
      setCategories(savedCategories)
      setAssignments(payoutFirms)
      setError(result.error ?? incomeResult.error)
      setReservePercent(percent)
      if (isTaxReservePreset(percent)) {
        setReserveMode("preset")
      } else {
        setReserveMode("custom")
        setCustomPercent(formatTaxReservePercent(percent))
      }
      setLoading(false)
    },
    [applyPreviewSample, previewSampleOnly, user?.id]
  )

  useEffect(() => {
    void reload(expenseCacheGeneration > 0)
  }, [reload, expenseCacheGeneration])

  useEffect(() => {
    if (previewSampleOnly) return
    const onFinancialInvalidation = (event: Event) => {
      const detail = (event as CustomEvent<{ userId?: string | null }>).detail
      if (user?.id && detail?.userId && detail.userId !== user.id) return
      void reload(true)
    }
    window.addEventListener(FINANCIAL_INVALIDATION_EVENT, onFinancialInvalidation)
    return () =>
      window.removeEventListener(
        FINANCIAL_INVALIDATION_EVENT,
        onFinancialInvalidation
      )
  }, [previewSampleOnly, reload, user?.id])

  useEffect(() => {
    if (previewSampleOnly) return
    if (!profileLoading && !user) {
      router.replace("/login")
    }
  }, [previewSampleOnly, profileLoading, user, router])

  useEffect(() => {
    if (previewSampleOnly) return
    return subscribePropFirmPayoutAssignments(() => {
      if (!user?.id) return
      setAssignments(peekPropFirmPayoutAssignments(user.id))
    })
  }, [previewSampleOnly, user?.id])

  useEffect(() => {
    if (!restrictsExpenseTracker || didAutoPresentGate.current) return
    didAutoPresentGate.current = true
    presentFeature("prop_firm")
  }, [presentFeature, restrictsExpenseTracker])

  const payoutItems = previewSampleOnly ? demoBundle.payoutItems : payouts.items
  const payoutAccountsById = previewSampleOnly
    ? demoBundle.accountsById
    : payouts.accountsById

  const overviewPayouts = useMemo(() => {
    if (previewSampleOnly) return demoOverviewPayouts(demoBundle)
    return filterPropFirmTrackerPayouts(payouts.items, payouts.accountsById, assignments).flatMap(
      (item) => {
        const payoutDate = payoutCalendarDay(item.payoutDate, item.dateMs)
        if (!payoutDate) return []
        return [
          {
            payoutDate,
            accountId: item.accountId,
            amountCents: decimalToCents(item.amount),
            assignedFirmName: assignments[item.id] ?? null,
            accountName: payouts.accountsById[item.accountId]?.name ?? null,
          },
        ]
      }
    )
  }, [assignments, demoBundle, payouts.accountsById, payouts.items, previewSampleOnly])

  const expandedExpenses = useMemo(() => expandPropFirmExpenses(expenses), [expenses])
  const recordedIncome = useMemo(() => expandTrackerIncome(income), [income])
  const withdrawalIncome = useMemo(() => {
    if (previewSampleOnly) {
      return trackerIncomeFromWithdrawals(demoBundle.payoutItems, demoBundle.accountsById)
    }
    return trackerIncomeFromWithdrawals(payouts.items, payouts.accountsById)
  }, [demoBundle, payouts.accountsById, payouts.items, previewSampleOnly])

  const overview = useMemo(
    () =>
      buildPropFirmYearOverview({
        year,
        expenses: expandedExpenses,
        payouts: overviewPayouts,
        reservePercent,
      }),
    [year, expandedExpenses, overviewPayouts, reservePercent]
  )

  const years = useMemo(() => {
    const found = new Set<number>([currentYear, year])
    for (const expense of expandedExpenses) {
      const value = Number(expense.datePaid.slice(0, 4))
      if (value >= 2000 && value <= 2100) found.add(value)
    }
    for (const row of recordedIncome) {
      const value = Number(row.dateReceived.slice(0, 4))
      if (value >= 2000 && value <= 2100) found.add(value)
    }
    for (const payout of overviewPayouts) {
      const value = Number(payout.payoutDate.slice(0, 4))
      if (value >= 2000 && value <= 2100) found.add(value)
    }
    return [...found].sort((a, b) => b - a)
  }, [currentYear, expandedExpenses, overviewPayouts, recordedIncome, year])

  const period = taxYearPeriod(year) ?? { start: `${year}-01-01`, end: `${year}-12-31` }

  const firms = useMemo(() => {
    const names = new Map<string, string>()
    for (const expense of expandedExpenses) {
      const key = propFirmKey(expense.propFirmName)
      if (!names.has(key)) names.set(key, expense.propFirmName.trim())
    }
    return [...names.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [expandedExpenses])

  const listFrom = from && from > period.start ? from : period.start
  const listTo = to && to < period.end ? to : period.end

  const filtered = useMemo(
    () =>
      filterPropFirmExpenses(expandedExpenses, {
        firm,
        category,
        from: listFrom,
        to: listTo,
        kind,
        project,
      }),
    [expandedExpenses, firm, category, listFrom, listTo, kind, project]
  )

  const money = useMemo(() => {
    const start = period.start
    const end = period.end
    const yearExpenses = expandedExpenses.filter(
      (expense) => expense.datePaid >= start && expense.datePaid <= end
    )
    const yearIncome = [...withdrawalIncome, ...recordedIncome].filter(
      (row) => row.dateReceived >= start && row.dateReceived <= end
    )
    return summarizeMoneyTracker({
      expensesCents: yearExpenses.map((expense) => expense.totalCostCents),
      income: yearIncome,
    })
  }, [expandedExpenses, period.end, period.start, recordedIncome, withdrawalIncome])

  const incomeHistory = useMemo(() => {
    return [...withdrawalIncome, ...recordedIncome]
      .filter((row) => row.dateReceived >= listFrom && row.dateReceived <= listTo)
      .sort((a, b) => b.dateReceived.localeCompare(a.dateReceived) || b.id.localeCompare(a.id))
  }, [listFrom, listTo, recordedIncome, withdrawalIncome])

  const spending = useMemo(() => summarizeExpenseTracker(filtered), [filtered])
  const yearSpending = useMemo(() => {
    const start = period.start
    const end = period.end
    const yearExpenses = expandedExpenses.filter(
      (expense) => expense.datePaid >= start && expense.datePaid <= end
    )
    return summarizeExpenseTracker(yearExpenses)
  }, [expandedExpenses, period.end, period.start])

  const monthlyIncomeExpense = useMemo(
    () =>
      buildMonthlyIncomeExpenseSeries({
        year,
        income: [...withdrawalIncome, ...recordedIncome],
        expenses: expandedExpenses,
      }),
    [expandedExpenses, recordedIncome, withdrawalIncome, year]
  )
  const projects = useMemo(() => {
    const names = new Map<string, string>()
    for (const expense of expenses) {
      const label = (expense.projectLabel ?? "").trim()
      if (!label) continue
      const key = label.toLowerCase()
      if (!names.has(key)) names.set(key, label)
    }
    return [...names.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [expenses])

  const accounts = useMemo(() => {
    if (previewSampleOnly) return demoBundle.accounts
    return payouts.accounts.map((account) => ({
      id: account.id,
      name: account.name?.trim() || "Account",
    }))
  }, [demoBundle.accounts, payouts.accounts, previewSampleOnly])

  const accountNames = useMemo(() => {
    const map = new Map<string, string>()
    for (const account of accounts) map.set(account.id, account.name)
    return map
  }, [accounts])

  const previewReadOnly = previewSampleOnly

  function requireWriteAccess(): boolean {
    if (!previewReadOnly) return true
    presentFeature("prop_firm")
    return false
  }

  async function saveDraft(draft: PropFirmExpenseDraft) {
    if (!requireWriteAccess() || !user?.id || busy) return
    setBusy(true)
    setFormError(null)
    const result = editing
      ? await updatePropFirmExpense(supabase, user.id, editing.id, draft, editing.source)
      : await createPropFirmExpense(supabase, user.id, draft)
    setBusy(false)
    if (result.error || !result.expense) {
      if (presentFeature("prop_firm")) return
      setFormError(result.error ?? "Couldn't save that expense.")
      return
    }
    if (draft.trackerKind !== "prop_firm" && draft.customCategory.trim()) {
      await saveExpenseCategory(supabase, user.id, draft.customCategory)
    }
    setEditorOpen(false)
    setEditing(null)
    await reload(true)
  }

  async function removeExpense() {
    if (!requireWriteAccess() || !user?.id || !editing || busy) return
    setBusy(true)
    const result = await deletePropFirmExpense(supabase, user.id, editing.id)
    setBusy(false)
    if (result.error) {
      if (presentFeature("prop_firm")) return
      setFormError(result.error)
      return
    }
    setEditorOpen(false)
    setEditing(null)
    await reload(true)
  }

  async function saveIncome(draft: TrackerIncomeDraft) {
    if (!requireWriteAccess() || !user?.id || busy) return
    setBusy(true)
    setFormError(null)
    const result = editingIncome
      ? await updateTrackerIncome(supabase, user.id, editingIncome.seriesId, draft)
      : await createTrackerIncome(supabase, user.id, draft)
    setBusy(false)
    if (result.error || !result.income) {
      if (presentFeature("prop_firm")) return
      setFormError(result.error ?? "Couldn't save that income.")
      return
    }
    setIncomeEditorOpen(false)
    setEditingIncome(null)
    await reload(true)
  }

  async function removeIncome() {
    if (!requireWriteAccess() || !user?.id || !editingIncome || busy) return
    setBusy(true)
    const result = await deleteTrackerIncome(supabase, user.id, editingIncome.seriesId)
    setBusy(false)
    if (result.error) {
      if (presentFeature("prop_firm")) return
      setFormError(result.error)
      return
    }
    setIncomeEditorOpen(false)
    setEditingIncome(null)
    await reload(true)
  }

  function persistReserve(percent: number) {
    if (previewReadOnly) {
      setReservePercent(percent)
      setReserveError(null)
      return
    }
    if (!user?.id) return
    if (reserveSaveTimer.current) window.clearTimeout(reserveSaveTimer.current)
    reserveSaveTimer.current = window.setTimeout(() => {
      const userId = user.id
      void saveTaxReservePercent(supabase, userId, percent).then(setReserveError)
    }, 250)
  }

  const propFirmChartMax = Math.max(
    ...overview.months.flatMap((month) => [month.expenseCents, month.payoutCents]),
    1
  )

  const showInitialLoading = loading && expenses.length === 0 && !error && !previewSampleOnly

  if (!previewSampleOnly && !profileLoading && !user) {
    return null
  }

  if (showsEntitlementVerification) {
    return (
      <div
        data-tt-expense-tracker-v2
        data-tt-presentation-root=""
        data-tt-presentation-migrated=""
        className={`tt-expense-v2-page max-lg:px-3 ${AUTH_PAGE_CONTAINER_CLASS}`}
      >
        <EntitlementStatusNotice
          status={entitlementStatus}
          onRetry={() => void refreshEntitlement()}
          className="mx-auto max-w-lg py-8"
        />
      </div>
    )
  }

  if (restrictsExpenseTracker && !expensePreviewActive) {
    return (
      <div
        data-tt-expense-tracker-v2
        data-tt-presentation-root=""
        data-tt-presentation-migrated=""
        className={`tt-expense-v2-page max-lg:px-3 ${AUTH_PAGE_CONTAINER_CLASS}`}
      >
        <div className="tt-expense-v2-stack py-4">
          <header className="tt-expense-v2-toolbar">
            <div className="min-w-0 flex-1">
              <h1 className="tt-expense-v2-title lg:sr-only">Expense Tracker</h1>
              <p className="tt-expense-v2-subtitle max-lg:sr-only">
                Track evaluations, funded payouts, business costs, and tax-ready exports.
              </p>
            </div>
          </header>
          <TraxProFeaturePreviewCard
            title="Prop Firm Expense Tracker"
            message="Track evaluations, funded payouts, tools, and tax-ready exports with TraxPro."
            feature="prop_firm"
            previewFeature="expenseTracker"
            testId="expenseTracker.upgrade"
          />
        </div>
      </div>
    )
  }

  const netTone = expenseTrackerNetTone(money.netCents)

  return (
    <div
      data-tt-expense-tracker-v2
      data-tt-presentation-root=""
      data-tt-presentation-migrated=""
      className={`tt-expense-v2-page max-lg:px-3 ${AUTH_PAGE_CONTAINER_CLASS}`}
    >
      <div className="tt-expense-v2-stack">
        {previewReadOnly ? (
          <TraxProPreviewBanner
            feature="prop_firm"
            subtitle="Sample expense and income data — your real ledger stays empty until you unlock TraxPro."
            testId="expenseTracker.preview.banner"
          />
        ) : null}

        <h1 className="sr-only">Expense Tracker</h1>
        <ExpenseTrackerV2Toolbar
          year={year}
          years={years}
          onYearChange={setYear}
          onAddIncome={() => {
            if (!requireWriteAccess()) return
            setEditingIncome(null)
            setFormError(null)
            setIncomeEditorOpen(true)
          }}
          onAddExpense={() => {
            if (!requireWriteAccess()) return
            setEditing(null)
            setFormError(null)
            setEditorOpen(true)
          }}
        />

        {error ? (
          <div className="tt-expense-v2-error">
            {error}{" "}
            <button type="button" onClick={() => void reload(true)} className="underline">
              Retry
            </button>
          </div>
        ) : null}

        {showInitialLoading ? (
          <p className="tt-expense-v2-muted">Loading expense tracker…</p>
        ) : (
          <>
            <div className="tt-expense-v2-kpi-grid">
              <div className="tt-expense-v2-kpi">
                <p className="tt-expense-v2-kpi-label">Total income</p>
                <p className="tt-expense-v2-kpi-value tt-expense-v2-kpi-value--positive">
                  {formatCents(money.incomeCents)}
                </p>
                <p className="tt-expense-v2-kpi-meta">
                  Withdrawals {formatCents(money.withdrawalCents)} · Business{" "}
                  {formatCents(money.businessCents)}
                </p>
              </div>
              <div className="tt-expense-v2-kpi">
                <p className="tt-expense-v2-kpi-label">Total expenses</p>
                <p className="tt-expense-v2-kpi-value tt-expense-v2-kpi-value--expense">
                  {formatCents(money.expenseCents)}
                </p>
              </div>
              <div className="tt-expense-v2-kpi">
                <p className="tt-expense-v2-kpi-label">Net income</p>
                <p
                  className={`tt-expense-v2-kpi-value ${
                    netTone === "positive"
                      ? "tt-expense-v2-kpi-value--positive"
                      : netTone === "negative"
                        ? "tt-expense-v2-kpi-value--negative"
                        : ""
                  }`}
                >
                  {formatCents(money.netCents)}
                </p>
              </div>
            </div>

            <ExpenseTrackerChartsSection
              months={monthlyIncomeExpense}
              categoryRows={yearSpending.byCategory}
            />

            <ExpenseTrackerBreakdownSection spending={spending} />

            <ExpenseTrackerPropFirmSection
              overview={overview}
              year={year}
              chartMax={propFirmChartMax}
              onExport={() => {
                if (!requireWriteAccess()) return
                setExportOpen(true)
              }}
            />

            <ExpenseTrackerTaxSection
              overview={overview}
              reserveMode={reserveMode}
              reservePercent={reservePercent}
              customPercent={customPercent}
              reserveError={reserveError}
              onReservePreset={(preset) => {
                setReserveMode("preset")
                setReservePercent(preset)
                setReserveError(null)
                persistReserve(preset)
              }}
              onReserveCustomMode={() => setReserveMode("custom")}
              onCustomPercentChange={(next, parsed) => {
                setCustomPercent(next)
                if (parsed == null) return
                setReservePercent(parsed)
                setReserveError(null)
                persistReserve(parsed)
              }}
            />

            <ExpenseTrackerTransactionSection
              tab={txTab}
              onTabChange={setTxTab}
              incomeHistory={incomeHistory}
              filteredExpenses={filtered}
              totalExpensesCount={expenses.length}
              accountNames={accountNames}
              kind={kind}
              onKindChange={setKind}
              project={project}
              onProjectChange={setProject}
              firm={firm}
              onFirmChange={setFirm}
              category={category}
              onCategoryChange={setCategory}
              from={from}
              onFromChange={setFrom}
              to={to}
              onToChange={setTo}
              projects={projects}
              firms={firms}
              categories={categories}
              onIncomeRowClick={(row) => {
                if (row.source === "withdrawal" && row.href) {
                  router.push(row.href)
                  return
                }
                if (!requireWriteAccess()) return
                const source = income.find((item) => item.id === row.seriesId) ?? row
                setEditingIncome(source)
                setFormError(null)
                setIncomeEditorOpen(true)
              }}
              onExpenseRowClick={(expense) => {
                if (!requireWriteAccess()) return
                const source = expenses.find((item) => item.id === expense.seriesId) ?? expense
                setEditing(source)
                setFormError(null)
                setEditorOpen(true)
              }}
            />
          </>
        )}
      </div>

      <PropFirmExpenseEditorModal
        open={editorOpen}
        expense={editing}
        accounts={accounts}
        categories={categories}
        busy={busy}
        error={formError}
        onClose={() => {
          if (busy) return
          setEditorOpen(false)
          setEditing(null)
        }}
        onSave={(draft) => void saveDraft(draft)}
        onDelete={editing ? () => void removeExpense() : undefined}
      />
      <TrackerIncomeEditorModal
        open={incomeEditorOpen}
        income={editingIncome}
        busy={busy}
        error={formError}
        onClose={() => {
          if (busy) return
          setIncomeEditorOpen(false)
          setEditingIncome(null)
        }}
        onSave={(draft) => void saveIncome(draft)}
        onDelete={editingIncome ? () => void removeIncome() : undefined}
      />
      <PropFirmExpenseTaxExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        expenses={expandedExpenses}
        payoutItems={payoutItems}
        accountsById={payoutAccountsById}
        initialYear={year}
        reservePercent={reservePercent}
        assignments={assignments}
      />
    </div>
  )
}