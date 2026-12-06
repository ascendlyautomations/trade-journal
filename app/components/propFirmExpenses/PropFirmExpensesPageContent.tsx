"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import PropFirmExpenseEditorModal from "@/app/components/propFirmExpenses/PropFirmExpenseEditorModal"
import PropFirmExpenseTaxExportModal from "@/app/components/propFirmExpenses/PropFirmExpenseTaxExportModal"
import TrackerIncomeEditorModal from "@/app/components/propFirmExpenses/TrackerIncomeEditorModal"
import EmptyState from "@/app/components/ui/EmptyState"
import EntitlementStatusNotice from "@/app/components/monetization/EntitlementStatusNotice"
import { AUTH_PAGE_CONTAINER_CLASS } from "@/lib/authenticatedPageShell"
import {
  buildDemoExpenseTrackerBundle,
  demoOverviewPayouts,
} from "@/lib/demoExpenseTrackerDataset"
import {
  buildExpenseHistoryLineMeta,
  expenseTrackerBarHeight,
  expenseTrackerNetTone,
} from "@/lib/expenseTrackerPresentation"
import {
  EXPENSE_TRACKER_KINDS,
  PROP_FIRM_EXPENSE_TYPES,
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
  TAX_RESERVE_PRESETS,
  UNASSIGNED_FIRM_KEY,
  buildPropFirmYearOverview,
  formatTaxReservePercent,
  isTaxReservePreset,
  loadTaxReservePercent,
  parseTaxReservePercent,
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
import { TRADETRAXS_PRO_PLAN } from "@/lib/tradeTraxsPlans"

export default function PropFirmExpensesPageContent() {
  useScrollPageTopOnMount()
  const router = useRouter()
  const { user, profile, loading: profileLoading } = useUserProfile()
  const {
    access,
    proFeatureUnlocked,
    showProLocks,
    presentFeature,
    entitlementStatus,
    refreshEntitlement,
  } = useProGate(profile)

  const restrictsExpenseTracker = showProLocks && !proFeatureUnlocked
  const [previewSampleActive, setPreviewSampleActive] = useState(false)
  const previewSampleOnly = restrictsExpenseTracker && previewSampleActive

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

  const chartMax = Math.max(
    ...overview.months.flatMap((month) => [month.expenseCents, month.payoutCents]),
    1
  )
  const mostProfitable = overview.firms.find((firmRow) => firmRow.key === overview.mostProfitableFirmKey)

  const showInitialLoading = loading && expenses.length === 0 && !error && !previewSampleOnly

  if (!previewSampleOnly && !profileLoading && !user) {
    return null
  }

  if (access === "unknown") {
    return (
      <div
        data-tt-expense-tracker-v2
        className={`tt-expense-v2-page max-md:px-3 ${AUTH_PAGE_CONTAINER_CLASS}`}
      >
        <EntitlementStatusNotice
          status={entitlementStatus}
          onRetry={() => void refreshEntitlement()}
          className="mx-auto max-w-lg py-8"
        />
      </div>
    )
  }

  if (restrictsExpenseTracker && !previewSampleActive) {
    return (
      <div
        data-tt-expense-tracker-v2
        className={`tt-expense-v2-page max-md:px-3 ${AUTH_PAGE_CONTAINER_CLASS}`}
      >
        <div className="tt-expense-v2-stack py-4">
          <header className="tt-expense-v2-toolbar">
            <div className="min-w-0 flex-1">
              <h1 className="tt-expense-v2-title lg:sr-only">Expense Tracker</h1>
              <p className="tt-expense-v2-subtitle max-md:sr-only">
                Track evaluations, funded payouts, business costs, and tax-ready exports.
              </p>
            </div>
          </header>
          <div className="tt-expense-v2-gate-card">
            <h2 className="text-lg font-semibold text-[var(--tt-text)]">
              Prop Firm Expense Tracker
            </h2>
            <p className="mt-2 text-sm text-[var(--tt-text-secondary)]">
              Track evaluations, funded payouts, tools, and tax-ready exports. Preview with sample
              data or unlock {TRADETRAXS_PRO_PLAN.name}.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                className="tt-expense-v2-btn-primary"
                onClick={() => presentFeature("prop_firm")}
              >
                Upgrade to {TRADETRAXS_PRO_PLAN.name}
              </button>
              <button
                type="button"
                className="tt-expense-v2-btn-secondary"
                onClick={() => {
                  setPreviewSampleActive(true)
                }}
              >
                Preview sample data
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const netTone = expenseTrackerNetTone(money.netCents)

  return (
    <div
      data-tt-expense-tracker-v2
      className={`tt-expense-v2-page max-md:px-3 ${AUTH_PAGE_CONTAINER_CLASS}`}
    >
      <div className="tt-expense-v2-stack">
        {previewReadOnly ? (
          <div className="tt-expense-v2-preview-banner">
            <span>
              Sample data — unlock {TRADETRAXS_PRO_PLAN.name} to track your real expenses and
              income.
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="tt-expense-v2-btn-primary"
                onClick={() => presentFeature("prop_firm")}
              >
                Unlock
              </button>
              <button
                type="button"
                className="tt-expense-v2-btn-secondary"
                onClick={() => setPreviewSampleActive(false)}
              >
                Exit preview
              </button>
            </div>
          </div>
        ) : null}

        <header className="tt-expense-v2-toolbar">
          <div className="min-w-0 flex-1">
            <h1 className="tt-expense-v2-title lg:sr-only">Expense Tracker</h1>
            <p className="tt-expense-v2-subtitle max-md:sr-only">
              {year} income and expenses. Withdrawals you already recorded are included.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-xs text-[var(--tt-text-muted)]">
              Tax year
              <select
                value={year}
                onChange={(event) => setYear(Number(event.target.value))}
                className="tt-expense-v2-select"
                aria-label="Tax year"
              >
                {years.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => {
                if (!requireWriteAccess()) return
                setEditingIncome(null)
                setFormError(null)
                setIncomeEditorOpen(true)
              }}
              className="tt-expense-v2-btn-secondary"
              data-tt-tour-target="expenseTrackerIncome"
            >
              Add income
            </button>
            <button
              type="button"
              onClick={() => {
                if (!requireWriteAccess()) return
                setEditing(null)
                setFormError(null)
                setEditorOpen(true)
              }}
              className="tt-expense-v2-btn-primary"
              data-tt-tour-target="expenseTrackerAdd"
            >
              Add expense
            </button>
          </div>
        </header>

        <Link href="/withdrawals" className="tt-expense-v2-workflow-link">
          <span className="min-w-0">
            <span className="tt-expense-v2-workflow-title">Trading Payouts</span>
            <span className="tt-expense-v2-workflow-meta">
              Live withdrawals and funded prop payout cycles
            </span>
          </span>
          <span className="shrink-0 text-lg text-[var(--tt-positive)]" aria-hidden>
            →
          </span>
        </Link>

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
                <p className="tt-expense-v2-kpi-label">Income</p>
                <p className="tt-expense-v2-kpi-value tt-expense-v2-kpi-value--positive">
                  {formatCents(money.incomeCents)}
                </p>
              </div>
              <div className="tt-expense-v2-kpi">
                <p className="tt-expense-v2-kpi-label">Expenses</p>
                <p className="tt-expense-v2-kpi-value">{formatCents(money.expenseCents)}</p>
              </div>
              <div className="tt-expense-v2-kpi">
                <p className="tt-expense-v2-kpi-label">Net</p>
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
                <p className="tt-expense-v2-kpi-meta">
                  Withdrawals {formatCents(money.withdrawalCents)} · Business{" "}
                  {formatCents(money.businessCents)}
                </p>
              </div>
            </div>

            <div className="tt-expense-v2-two-col">
              <section className="min-w-0">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <h2 className="tt-expense-v2-section-title mb-0">Income</h2>
                  <Link href="/withdrawals" className="text-xs font-semibold text-[var(--tt-accent)]">
                    Withdrawals
                  </Link>
                </div>
                {incomeHistory.length === 0 ? (
                  <EmptyState
                    title="No income yet"
                    description="Withdrawals you already recorded show up here. Add business income for money a project receives."
                  />
                ) : (
                  <div className="tt-expense-v2-history-list">
                    {incomeHistory.map((row) => (
                      <button
                        key={row.id}
                        type="button"
                        onClick={() => {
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
                        className="tt-expense-v2-history-row"
                      >
                        <span className="min-w-0">
                          <span className="tt-expense-v2-history-primary">{row.name}</span>
                          <span className="tt-expense-v2-history-secondary">
                            {incomeHistorySubtitle(row)}
                          </span>
                        </span>
                        <span className="tt-expense-v2-history-amount tt-expense-v2-income-amount">
                          {formatCents(row.amountCents)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              <section className="min-w-0">
                <h2 className="tt-expense-v2-section-title">Expenses</h2>
                <div className="tt-expense-v2-filter-bar mb-3">
                  <select
                    value={kind}
                    onChange={(event) => setKind(event.target.value)}
                    className="tt-expense-v2-select"
                    aria-label="Filter by expense type"
                  >
                    <option value="all">All types</option>
                    {EXPENSE_TRACKER_KINDS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={project}
                    onChange={(event) => setProject(event.target.value)}
                    className="tt-expense-v2-select"
                    aria-label="Filter by business or project"
                  >
                    <option value="all">All projects</option>
                    {projects.map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={firm}
                    onChange={(event) => setFirm(event.target.value)}
                    className="tt-expense-v2-select"
                    aria-label="Filter by name"
                  >
                    <option value="all">All names</option>
                    {firms.map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    className="tt-expense-v2-select"
                    aria-label="Filter by category"
                  >
                    <option value="all">All categories</option>
                    {PROP_FIRM_EXPENSE_TYPES.map((type) => (
                      <option key={type.value} value={type.value}>
                        Prop firm · {type.label}
                      </option>
                    ))}
                    {categories.map((name) => (
                      <option key={name} value={`custom:${name.toLowerCase()}`}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={from}
                    onChange={(event) => setFrom(event.target.value)}
                    className="tt-expense-v2-input"
                    aria-label="From date"
                  />
                  <input
                    type="date"
                    value={to}
                    onChange={(event) => setTo(event.target.value)}
                    className="tt-expense-v2-input"
                    aria-label="To date"
                  />
                </div>
                {filtered.length === 0 ? (
                  <EmptyState
                    title={expenses.length === 0 ? "No expenses yet" : "No expenses in this view"}
                    description="Add a prop firm fee, business cost, or trading tool."
                  />
                ) : (
                  <div className="tt-expense-v2-history-list">
                    {filtered.map((expense) => {
                      const meta = buildExpenseHistoryLineMeta(
                        expense,
                        expense.accountId ? accountNames.get(expense.accountId) : undefined
                      )
                      return (
                        <button
                          key={expense.id}
                          type="button"
                          onClick={() => {
                            if (!requireWriteAccess()) return
                            const source =
                              expenses.find((item) => item.id === expense.seriesId) ?? expense
                            setEditing(source)
                            setFormError(null)
                            setEditorOpen(true)
                          }}
                          className="tt-expense-v2-history-row"
                        >
                          <span className="min-w-0">
                            <span className="tt-expense-v2-history-primary">{meta.primary}</span>
                            <span className="tt-expense-v2-history-secondary">{meta.secondary}</span>
                          </span>
                          <span className="tt-expense-v2-history-amount">
                            {formatCents(meta.amountCents)}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </section>
            </div>

            <section className="min-w-0">
              <h2 className="tt-expense-v2-section-title">Breakdown</h2>
              <div className="tt-expense-v2-breakdown-grid">
                <Breakdown title="Type" rows={spending.byKind} empty="No spending yet." />
                <Breakdown title="Category" rows={spending.byCategory} empty="No categories yet." />
                <Breakdown
                  title="Business or project"
                  rows={spending.byProject}
                  empty="No projects yet."
                />
              </div>
            </section>

            <section
              id="prop-firm"
              className="min-w-0 scroll-mt-24"
              data-tt-tour-target="expenseTrackerAnalytics"
            >
              <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="tt-expense-v2-section-title mb-1">Prop firm</h2>
                  <p className="text-sm text-[var(--tt-text-secondary)]">
                    Payouts {formatCents(overview.payoutCents)} · Expenses{" "}
                    {formatCents(overview.expenseCents)} · Net {formatCents(overview.netCents)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!requireWriteAccess()) return
                    setExportOpen(true)
                  }}
                  className="tt-expense-v2-btn-secondary"
                  data-tt-tour-target="expenseTrackerExport"
                >
                  Download CSV
                </button>
              </div>

              <div className="tt-expense-v2-two-col mb-3">
                <div className="tt-expense-v2-card tt-expense-v2-card-pad">
                  <p className="text-xs text-[var(--tt-text-muted)]">Estimated Tax Reserve</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--tt-text)]">
                    {formatCents(overview.reserveCents)}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {TAX_RESERVE_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setReserveMode("preset")
                          setReservePercent(preset)
                          setReserveError(null)
                          persistReserve(preset)
                        }}
                        className={`tt-expense-v2-chip ${
                          reserveMode === "preset" && reservePercent === preset
                            ? "tt-expense-v2-chip--active"
                            : ""
                        }`}
                      >
                        {preset}%
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setReserveMode("custom")}
                      className={`tt-expense-v2-chip ${
                        reserveMode === "custom" ? "tt-expense-v2-chip--active" : ""
                      }`}
                    >
                      Custom
                    </button>
                  </div>
                  {reserveMode === "custom" ? (
                    <label className="mt-2 block text-xs text-[var(--tt-text-muted)]">
                      Custom percentage
                      <input
                        inputMode="decimal"
                        value={customPercent}
                        onChange={(event) => {
                          const next = event.target.value
                          setCustomPercent(next)
                          const parsed = parseTaxReservePercent(next)
                          if (parsed == null) return
                          setReservePercent(parsed)
                          setReserveError(null)
                          persistReserve(parsed)
                        }}
                        placeholder="22.5"
                        className="tt-expense-v2-input mt-1 w-28"
                        aria-label="Custom tax reserve percentage"
                      />
                    </label>
                  ) : null}
                  {reserveError ? (
                    <p className="mt-2 text-sm text-[var(--tt-negative)]">{reserveError}</p>
                  ) : null}
                </div>
                <div className="tt-expense-v2-kpi">
                  <p className="tt-expense-v2-kpi-label">Potential Tax-Deductible Expenses</p>
                  <p className="tt-expense-v2-kpi-value">
                    {formatCents(overview.deductibleEstimateCents)}
                  </p>
                  <p className="tt-expense-v2-kpi-meta">Unverified estimate</p>
                </div>
              </div>

              <div className="tt-expense-v2-two-col">
                <section className="min-w-0">
                  <h3 className="tt-expense-v2-section-title">Firms</h3>
                  {mostProfitable ? (
                    <p className="mb-3 text-sm text-[var(--tt-positive)]">
                      Most profitable: {mostProfitable.label}
                    </p>
                  ) : (
                    <p className="mb-3 text-sm text-[var(--tt-text-muted)]">
                      No firm is attributed for {year} yet.
                    </p>
                  )}
                  {overview.firms.length === 0 ? (
                    <p className="tt-expense-v2-muted">No spending or payouts in {year}.</p>
                  ) : (
                    <ul className="space-y-2">
                      {overview.firms.map((firmRow) => (
                        <li
                          key={firmRow.key}
                          className={`tt-expense-v2-card tt-expense-v2-card-pad ${
                            firmRow.key === overview.mostProfitableFirmKey
                              ? "tt-expense-v2-firm-highlight"
                              : ""
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <p className="font-medium text-[var(--tt-text)]">{firmRow.label}</p>
                            <p
                              className={`shrink-0 tabular-nums text-sm font-semibold ${
                                firmRow.netCents > 0
                                  ? "text-[var(--tt-positive)]"
                                  : firmRow.netCents < 0
                                    ? "text-[var(--tt-negative)]"
                                    : "text-[var(--tt-text)]"
                              }`}
                            >
                              {formatCents(firmRow.netCents)} net
                            </p>
                          </div>
                          <p className="mt-1 text-xs text-[var(--tt-text-muted)]">
                            Spent {formatCents(firmRow.spentCents)} · Payouts{" "}
                            {formatCents(firmRow.payoutCents)}
                          </p>
                          {firmRow.key === UNASSIGNED_FIRM_KEY ? (
                            <p className="mt-1 text-xs text-[var(--tt-text-muted)]">
                              These payouts are not tied to one recorded prop firm.
                            </p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
                <section className="min-w-0">
                  <h3 className="tt-expense-v2-section-title">Payouts vs. expenses</h3>
                  <div className="tt-expense-v2-card tt-expense-v2-card-pad">
                    <p className="mb-3 text-xs text-[var(--tt-text-muted)]">
                      <span className="tt-expense-v2-chart-legend-payout">Payouts</span>
                      {" · "}
                      <span className="tt-expense-v2-chart-legend-expense">Expenses</span>
                    </p>
                    <div className="flex h-36 items-end gap-1">
                      {overview.months.map((month) => (
                        <div
                          key={month.monthKey}
                          className="flex min-w-0 flex-1 flex-col items-center gap-1"
                        >
                          <div className="flex h-28 items-end gap-0.5">
                            <div
                              className="w-1.5 rounded-t sm:w-2 tt-expense-v2-bar-payout"
                              style={{
                                height: expenseTrackerBarHeight(month.payoutCents, chartMax),
                              }}
                              title={`${month.label} payouts: ${formatCents(month.payoutCents)}`}
                            />
                            <div
                              className="w-1.5 rounded-t sm:w-2 tt-expense-v2-bar-expense"
                              style={{
                                height: expenseTrackerBarHeight(month.expenseCents, chartMax),
                              }}
                              title={`${month.label} expenses: ${formatCents(month.expenseCents)}`}
                            />
                          </div>
                          <span className="text-[10px] text-[var(--tt-text-muted)]">
                            {month.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              </div>
            </section>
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

function Breakdown({
  title,
  rows,
  empty,
}: {
  title: string
  rows: Array<{ key: string; label: string; totalCents: number }>
  empty: string
}) {
  const max = Math.max(...rows.map((row) => row.totalCents), 1)
  return (
    <section className="tt-expense-v2-card tt-expense-v2-card-pad">
      <h2 className="tt-expense-v2-section-title mb-2">{title}</h2>
      {rows.length === 0 ? (
        <p className="tt-expense-v2-muted">{empty}</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.key}>
              <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                <span className="truncate text-[var(--tt-text)]">{row.label}</span>
                <span className="shrink-0 tabular-nums text-[var(--tt-text-secondary)]">
                  {formatCents(row.totalCents)}
                </span>
              </div>
              <div className="tt-expense-v2-breakdown-bar">
                <div
                  className="tt-expense-v2-breakdown-bar-fill"
                  style={{ width: `${(row.totalCents / max) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}