"use client"

import "../../../analyticsDesktopTheme.css"
import { isExploreWriteBlocked } from "@/lib/exploreWriteGuard"
import "../../../propFirmDesktop.css"
import "@/app/components/propfirm/propfirmV2Canvas.css"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react"
import { supabase } from "@/lib/supabaseClient"
import {
  buildPropfirmEquityCurveData,
  computePropfirmAccountMetrics,
  computePropfirmEvalDisplayStatus,
  computePropfirmFundedDisplayStatus,
  computePayoutDrawdownFloor,
  formatPropfirmUsd,
  parseAccountSizeToNumber,
  selectPropfirmEquityCurveInputs,
  type ConsistencyRuleResult,
  type PropfirmAccountRules,
  type PropfirmEquityCurveScope,
  type PropfirmTrade,
  type TrailingDrawdownResult,
} from "@/lib/propfirmMetrics"
import TraxProFeaturePreviewCard from "@/app/components/monetization/TraxProFeaturePreviewCard"
import CustomSelect from "@/app/components/CustomSelect"
import EmptyState from "@/app/components/ui/EmptyState"
import { FeedbackModal, useFeedbackPopup } from "@/app/components/ui"
import { SkeletonAnalyticsPage } from "@/app/components/ui/skeletons"
import {
  dashboardInsightBodyClass,
  dashboardInsightMetricNegativeClass,
  dashboardInsightMetricPositiveClass,
} from "@/app/components/dashboard/dashboardInsightStyles"
import { propFirmModeAccountIdFromQuery } from "@/lib/dashboardPropFirmContext"
import { useProGate } from "@/lib/useProGate"
import EntitlementStatusNotice from "@/app/components/monetization/EntitlementStatusNotice"
import { formatPnlCurrency } from "@/lib/formatMoney"
import SignedFinancialText from "@/app/components/presentation/SignedFinancialText"
import {
  MANAGE_ACCOUNTS_VALUE,
  navigateToManageAccounts,
} from "@/app/components/TradeFilterBar"
import {
  formatAccountNameWithSizeDisplay,
  formatTradingAccountSelectorLabel,
} from "@/lib/tradeAccountDisplay"
import Modal from "@/app/components/ui/Modal"
import AchievementUploadModal, {
  type AchievementUploadInitialValues,
} from "@/app/components/AchievementUploadModal"
import { fetchAchievementsForAccounts } from "@/lib/fetchAccountAchievements"
import type { Achievement } from "@/lib/achievements"
import CreateAccountModal from "@/app/components/CreateAccountModal"
import PropFirmEvalContinuanceModal from "@/app/components/propfirm/PropFirmEvalContinuanceModal"
import PayoutSetupModal, {
  type PayoutSetupValues,
} from "@/app/components/PayoutSetupModal"
import PropFirmPayoutHistoryModal from "@/app/components/propfirm/PropFirmPayoutHistoryModal"
import PropfirmProfitTargetProgressBar from "@/app/components/propfirm/PropfirmProfitTargetProgressBar"
import MobileWebPropFirmSurface from "@/app/components/mobile/analytics/MobileWebPropFirmSurface"
import PropFirmDesktopView, {
  PropFirmDesktopHeader,
  PropFirmDesktopSkeleton,
  type PropFirmDesktopModel,
} from "@/app/components/propfirm/PropFirmDesktopView"
import PropFirmEquityCurveCard from "@/app/components/propfirm/PropFirmEquityCurveCard"
import PropFirmPortfolioView from "@/app/components/propfirm/PropFirmPortfolioView"
import {
  expandPropFirmExpenses,
  loadPropFirmExpenses,
  summarizePropFirmExpenses,
  decimalToCents,
  type PropFirmExpenseAnalytics,
  type PropFirmExpenseRecord,
} from "@/lib/propFirmExpenses"
import { filterPropFirmTrackerPayouts } from "@/lib/payoutHistory"
import { loadPropFirmPayoutAssignments } from "@/lib/propFirmPayoutAssignments"
import { useWithdrawalsHistory } from "@/lib/useWithdrawalsHistory"
import { useUserProfile } from "@/lib/useUserProfile"
import {
  buildPayoutCycleContext,
  fetchPayoutCycleHistoryByAccountIds,
  isEvalPropfirmAccount,
  isFundedPropfirmAccount,
  mergeFundedPayoutHistory,
  PROPFIRM_ALL_ACCOUNTS_VALUE,
  resolveDefaultPayoutDrawdownBehavior,
  selectActivePayoutCycle,
  summarizeAccountPayouts,
  applyRecordedPayoutToHistory,
  selectCompletedPayoutHistory,
  formatPayoutHistoryDate,
  selectRecordedPayoutEquityEvents,
  type AccountPayoutCycle,
  type PayoutHistoryEntry,
  type PendingPropFirmPayoutRecord,
  type RecordAccountPayoutResult,
} from "@/lib/propfirmPayoutCycles"
import {
  ACCOUNT_DROPDOWN_TRIGGER_COMPACT_CLASS,
  SELECT_MENU_CLASS,
} from "@/lib/accountDropdownStyles"
import {
  buildCreateFundedAccountFormInitial,
  buildPropFirmMilestoneAchievementInitials,
  graduatePropFirmEvalToFunded,
  propFirmMilestoneUploadConfig,
  type PropFirmMilestoneKind,
} from "@/lib/propfirmMilestones"
import {
  mapTradingAccountRow,
  type CreateTradingAccountPayload,
  type TradingAccountListItem,
} from "@/lib/tradingAccounts"
import { resolveAccountModeForSave } from "@/lib/createAccountForm"
import { invalidateAccountsCache } from "@/lib/appDataCache"
import { isBackendV2Enabled } from "@/lib/backendV2/flags"
import {
  getPropFirmBootstrapInvalidateEpoch,
  readPropFirmBootstrapCache,
  subscribePropFirmBootstrapCache,
} from "@/lib/backendV2/propFirmBootstrapCache"
import { invalidateBackendV2FinancialCaches } from "@/lib/backendV2/financialCacheInvalidation.ts"
import type { PropFirmBootstrapV1 } from "@/lib/backendV2/propFirmBootstrapContracts"
import {
  loadPropFirmBootstrapForUser,
  maybeRevalidatePropFirmBootstrap,
  PropFirmBootstrapStaleError,
  snapshotPropFirmBootstrapPageData,
} from "@/lib/backendV2/propFirmBootstrapRepository"
import {
  isPropFirmLegacyFallbackError,
  isPropFirmRpcUnavailable,
  logPropFirmLegacyFallback,
  readPropFirmForceLegacySession,
  clearPropFirmForceLegacySession,
  writePropFirmForceLegacySession,
} from "@/lib/backendV2/propFirmRpcCompat"
import { isDemoModeActive } from "@/lib/demo/demoMode"
import { isDemoUserId } from "@/lib/demo/constants"
import { requestDemoSignup } from "@/lib/demo/requestDemoSignup"
import {
  getDemoPayoutCyclesByAccountId,
  getDemoPropfirmAccounts,
  getDemoPropfirmTrades,
} from "@/lib/demo/demoPropfirm"

const PROPFIRM_MODAL_MUTED = "text-[var(--tt-text-muted)]"

const PROPFIRM_ACCOUNT_FIELDS =
  "id,name,account_size,account_number,mode,consistency,max_drawdown,daily_drawdown,profit_target,winning_days,winning_day_threshold,payout_drawdown_behavior,remember_payout_drawdown_behavior"

const PROPFIRM_TRADE_FIELDS =
  "id,pnl,date,trade_date,entry_time,exit_time,created_at"

type PropfirmAccount = PropfirmAccountRules & {
  id: string | number
  name?: string | null
  account_number?: string | null
  mode?: string | null
  daily_drawdown?: number | string | null
  winning_days?: number | string | null
  winning_day_threshold?: number | string | null
  payout_drawdown_behavior?: string | null
  remember_payout_drawdown_behavior?: boolean | null
}

/** Default equity curve scope; wire to a toggle when adding Lifetime / Cycle views. */
const PROPFIRM_EQUITY_CURVE_SCOPE: PropfirmEquityCurveScope = "lifetime"

function PropfirmPageShell({ children }: { children: ReactNode }) {
  return (
    <div
      data-tt-propfirm-v2
      data-tt-presentation-root=""
      data-tt-presentation-migrated=""
      className="tt-propfirm-mode tt-propfirm-v2-page w-full px-3 pb-3 pt-0 md:pb-10 max-lg:px-3 max-lg:pb-3"
    >
      <div className="relative z-0 mx-auto mt-4 flex w-full min-w-0 max-w-[1600px] flex-col gap-4 px-1 md:mt-5 md:px-6 xl:px-8 2xl:px-12 max-lg:mt-1 max-lg:gap-3 max-lg:px-0">
        {children}
      </div>
    </div>
  )
}

function formatPropfirmAccountNameOnly(acc: PropfirmAccount) {
  const nameSize = formatAccountNameWithSizeDisplay(
    acc.name ?? "",
    acc.account_size as string | null | undefined
  )
  return nameSize || acc.name || "Account"
}

function tradingListItemToPropfirmAccount(
  item: TradingAccountListItem,
  previous?: PropfirmAccount
): PropfirmAccount {
  return {
    ...previous,
    id: item.id,
    name: item.name,
    account_size: item.size,
    account_number: item.account_number,
    mode: item.mode,
    consistency: item.rules?.consistency ?? null,
    max_drawdown: item.rules?.maxDrawdown ?? null,
    daily_drawdown: item.rules?.dailyDrawdown ?? null,
    profit_target: item.rules?.profitTarget ?? null,
    winning_days: item.rules?.winningDays ?? null,
    winning_day_threshold: item.rules?.winningDayThreshold ?? null,
  }
}

export default function PropFirmPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const accountFromUrl = searchParams.get("account")
  const { user, profile } = useUserProfile()
  const {
    access,
    verifiedTraxPro,
    restrictsPremiumFeatures,
    showsEntitlementVerification,
    presentFeature,
    entitlementStatus,
    refreshEntitlement,
  } = useProGate(profile)
  const canUsePropFirm = verifiedTraxPro
  const { showPopup, feedbackModalProps } = useFeedbackPopup()
  const withdrawals = useWithdrawalsHistory(user?.id)
  const [portfolioExpenses, setPortfolioExpenses] = useState<PropFirmExpenseRecord[]>([])
  const [portfolioExpenseLoading, setPortfolioExpenseLoading] = useState(false)
  const [payoutAssignments, setPayoutAssignments] = useState<Record<string, string>>({})
  const [planChecked, setPlanChecked] = useState(false)
  const [hasProAccess, setHasProAccess] = useState(false)
  const [accounts, setAccounts] = useState<PropfirmAccount[]>([])
  const [accountsLoaded, setAccountsLoaded] = useState(false)
  const [accountsLoadError, setAccountsLoadError] = useState<string | null>(null)
  const [accountFilter, setAccountFilter] = useState(PROPFIRM_ALL_ACCOUNTS_VALUE)
  const [trades, setTrades] = useState<PropfirmTrade[]>([])
  const [loadingTrades, setLoadingTrades] = useState(false)
  const [payoutCyclesByAccountId, setPayoutCyclesByAccountId] = useState<
    Record<string, AccountPayoutCycle[]>
  >({})
  const [loadingPayoutHistory, setLoadingPayoutHistory] = useState(false)
  const [accountAchievements, setAccountAchievements] = useState<Achievement[]>([])
  const [loadingAccountAchievements, setLoadingAccountAchievements] =
    useState(false)
  const [payoutModalOpen, setPayoutModalOpen] = useState(false)
  const [payoutSetupOpen, setPayoutSetupOpen] = useState(false)
  const [payoutSetupKey, setPayoutSetupKey] = useState(0)
  const [payoutHistoryOpen, setPayoutHistoryOpen] = useState(false)
  const [pendingPropFirmPayout, setPendingPropFirmPayout] =
    useState<PendingPropFirmPayoutRecord | null>(null)
  const [achievementUploadOpen, setAchievementUploadOpen] = useState(false)
  const [achievementUploadInitial, setAchievementUploadInitial] = useState<
    AchievementUploadInitialValues | undefined
  >(undefined)
  const [activeMilestoneKind, setActiveMilestoneKind] =
    useState<PropFirmMilestoneKind | null>(null)
  const [evalContinuanceOpen, setEvalContinuanceOpen] = useState(false)
  const [evalContinuanceAccount, setEvalContinuanceAccount] =
    useState<PropfirmAccount | null>(null)
  const [evalContinuanceBusy, setEvalContinuanceBusy] = useState(false)
  const [graduateFundedEditorOpen, setGraduateFundedEditorOpen] = useState(false)
  const propFirmV2Enabled = isBackendV2Enabled("propFirm")
  const [propFirmUseLegacy, setPropFirmUseLegacy] = useState(
    () => readPropFirmForceLegacySession()
  )
  const propFirmV2Active = propFirmV2Enabled && !propFirmUseLegacy
  const propFirmBootstrapRef = useRef<PropFirmBootstrapV1 | null>(null)
  const propFirmLoadGenerationRef = useRef(0)
  const appliedPropFirmAccountRef = useRef<string | null>(null)
  const propFirmBootstrapInvalidateEpoch = useSyncExternalStore(
    subscribePropFirmBootstrapCache,
    getPropFirmBootstrapInvalidateEpoch,
    getPropFirmBootstrapInvalidateEpoch
  )

  const isAllAccountsView = accountFilter === PROPFIRM_ALL_ACCOUNTS_VALUE

  const selectedAccount = useMemo(() => {
    if (isAllAccountsView) return null
    return (
      accounts.find((account) => String(account.id) === accountFilter) ?? null
    )
  }, [accounts, accountFilter, isAllAccountsView])

  useEffect(() => {
    if (!accountsLoaded) return
    const requested = String(accountFromUrl ?? "").trim()
    if (!requested || appliedPropFirmAccountRef.current === requested) return
    appliedPropFirmAccountRef.current = requested
    const nextId = propFirmModeAccountIdFromQuery(requested, accounts)
    if (nextId) setAccountFilter(nextId)
  }, [accountsLoaded, accounts, accountFromUrl])

  const fundedAccounts = useMemo(
    () => accounts.filter((account) => isFundedPropfirmAccount(account.mode)),
    [accounts]
  )

  const payoutCycles = useMemo(() => {
    if (!selectedAccount) return []
    return payoutCyclesByAccountId[String(selectedAccount.id)] ?? []
  }, [selectedAccount, payoutCyclesByAccountId])

  const isFundedAccountSelected =
    selectedAccount != null && isFundedPropfirmAccount(selectedAccount.mode)

  const isEvalAccountSelected =
    selectedAccount != null && isEvalPropfirmAccount(selectedAccount.mode)

  const showPassEvalControls = isEvalAccountSelected

  const showPayoutHistoryButton =
    isAllAccountsView || isFundedAccountSelected

  const showPayoutControls = isFundedAccountSelected

  const showAccountDashboard = selectedAccount != null

  const activePayoutCycle = useMemo(
    () => selectActivePayoutCycle(payoutCycles),
    [payoutCycles]
  )

  const payoutSummary = useMemo(
    () => summarizeAccountPayouts(payoutCycles),
    [payoutCycles]
  )

  const completedPayoutHistory = useMemo((): PayoutHistoryEntry[] => {
    if (isAllAccountsView) {
      return mergeFundedPayoutHistory(
        fundedAccounts,
        payoutCyclesByAccountId,
        (account) =>
          formatPropfirmAccountNameOnly(account as PropfirmAccount)
      )
    }

    if (!selectedAccount) return []

    const accountName = formatPropfirmAccountNameOnly(selectedAccount)
    return selectCompletedPayoutHistory(payoutCycles).map((payout) => ({
      ...payout,
      accountName,
    }))
  }, [
    isAllAccountsView,
    fundedAccounts,
    payoutCyclesByAccountId,
    selectedAccount,
    payoutCycles,
  ])

  const payoutHistorySubtitle = isAllAccountsView
    ? "Payouts and achievements across your prop firm accounts, newest first."
    : "View payouts and achievements recorded for this trading account."

  const visibleAccountAchievements = useMemo(() => {
    if (isAllAccountsView) return accountAchievements
    if (!selectedAccount) return []
    return accountAchievements.filter(
      (achievement) =>
        String(achievement.account_id) === String(selectedAccount.id)
    )
  }, [accountAchievements, isAllAccountsView, selectedAccount])

  const payoutCycleContext = useMemo(() => {
    const startingBalance = selectedAccount
      ? parseAccountSizeToNumber(selectedAccount)
      : 0
    return buildPayoutCycleContext(activePayoutCycle, startingBalance)
  }, [activePayoutCycle, selectedAccount])

  const accountMetrics = useMemo(
    () =>
      computePropfirmAccountMetrics(trades, selectedAccount, payoutCycleContext),
    [trades, selectedAccount, payoutCycleContext]
  )

  const {
    cycleDailyMetrics,
    lifetimeDailyMetrics,
    startingBalance,
    cycleTrailingMetrics,
    lifetimeTrailingMetrics,
    cycleConsistencyMetrics,
    cyclePnL,
    cycleProgress,
    displayCurrentBalance,
    lifetimeTotalPnL,
  } = accountMetrics
  const { winningDays, worstDailyLossUsed } = cycleDailyMetrics
  const lifetimeDailyRows = lifetimeDailyMetrics.dailyRows

  const accountSelectOptions = useMemo(
    () => [
      { value: PROPFIRM_ALL_ACCOUNTS_VALUE, label: "All Accounts" },
      { value: "__divider__", label: "----------------", disabled: true },
      ...accounts.map((acc) => ({
        value: String(acc.id),
        label: formatTradingAccountSelectorLabel({
          name: acc.name,
          account_size: acc.account_size as string | null | undefined,
          account_number: acc.account_number,
          mode: acc.mode,
        }),
      })),
      { value: MANAGE_ACCOUNTS_VALUE, label: "⚙️ Manage Accounts" },
    ],
    [accounts]
  )
  useEffect(() => {
    if (!planChecked || !hasProAccess || !user?.id || isDemoUserId(user.id)) {
      setPortfolioExpenses([])
      return
    }
    let cancelled = false
    async function loadPortfolioFinancials() {
      setPortfolioExpenseLoading(true)
      try {
        const userId = user!.id
        const [expenseResult, assignments] = await Promise.all([
          loadPropFirmExpenses(supabase, userId, { force: false }),
          loadPropFirmPayoutAssignments(supabase, userId, { force: false }),
        ])
        if (cancelled) return
        setPortfolioExpenses(expenseResult.expenses)
        setPayoutAssignments(assignments)
      } finally {
        if (!cancelled) setPortfolioExpenseLoading(false)
      }
    }
    void loadPortfolioFinancials()
    return () => {
      cancelled = true
    }
  }, [planChecked, hasProAccess, user?.id])

  const portfolioExpenseAnalytics = useMemo((): PropFirmExpenseAnalytics | null => {
    if (!isAllAccountsView) return null
    const payoutItems = filterPropFirmTrackerPayouts(
      withdrawals.items,
      withdrawals.accountsById,
      payoutAssignments
    )
    const payoutCents = payoutItems.reduce(
      (sum, item) => sum + decimalToCents(item.amount),
      0
    )
    if (portfolioExpenses.length === 0 && payoutCents <= 0) return null
    return summarizePropFirmExpenses(expandPropFirmExpenses(portfolioExpenses), payoutCents)
  }, [
    isAllAccountsView,
    payoutAssignments,
    portfolioExpenses,
    withdrawals.accountsById,
    withdrawals.items,
  ])

  const equityCurveData = useMemo(() => {
    if (!showAccountDashboard) return []
    const { startingBalance: curveStart } = selectPropfirmEquityCurveInputs(
      accountMetrics,
      PROPFIRM_EQUITY_CURVE_SCOPE
    )
    return buildPropfirmEquityCurveData(
      trades,
      curveStart,
      selectRecordedPayoutEquityEvents(payoutCycles)
    )
  }, [accountMetrics, showAccountDashboard, trades, payoutCycles])

  useEffect(() => {
    if (!user?.id) {
      setHasProAccess(false)
      setPlanChecked(true)
      return
    }
    if (showsEntitlementVerification) {
      setPlanChecked(false)
      return
    }
    setHasProAccess(canUsePropFirm)
    setPlanChecked(true)
  }, [user?.id, access, canUsePropFirm])

  const loadAccounts = useCallback(async () => {
    if (propFirmV2Active) {
      const cached = user?.id ? readPropFirmBootstrapCache(user.id) : null
      if (cached) {
        propFirmBootstrapRef.current = cached
        const snapshot = snapshotPropFirmBootstrapPageData(cached)
        setAccounts(snapshot.accounts as PropfirmAccount[])
        setPayoutCyclesByAccountId(snapshot.payoutCyclesByAccountId)
        setAccountAchievements(snapshot.achievements)
        setTrades(snapshot.trades)
        setAccountsLoadError(null)
        setAccountsLoaded(true)
        return
      }
    }

    if (isDemoUserId(user?.id)) {
      setAccounts(getDemoPropfirmAccounts() as PropfirmAccount[])
      setAccountsLoadError(null)
      setAccountsLoaded(true)
      return
    }

    if (!user?.id) {
      setAccountsLoaded(true)
      return
    }

    setAccountsLoaded(false)
    setAccountsLoadError(null)

    const { data, error } = await supabase
      .from("accounts")
      .select(PROPFIRM_ACCOUNT_FIELDS)
      .eq("user_id", user.id)
      .eq("category", "Prop Firm")

    if (error) {
      console.error(error)
      setAccountsLoadError("We couldn't load your prop firm accounts. Please try again.")
      setAccountsLoaded(true)
      return
    }

    setAccounts(data || [])
    setAccountsLoadError(null)
    setAccountsLoaded(true)
  }, [propFirmV2Active, user?.id])

  useEffect(() => {
    if (!propFirmV2Active || !planChecked || !hasProAccess || !user?.id) return
    if (isDemoUserId(user.id)) return

    const generation = ++propFirmLoadGenerationRef.current
    let cancelled = false

    async function loadPropFirmV2() {
      setAccountsLoaded(false)
      setAccountsLoadError(null)
      setLoadingPayoutHistory(true)
      setLoadingAccountAchievements(true)
      setLoadingTrades(true)
      let fallbackToLegacy = false
      try {
        const result = await loadPropFirmBootstrapForUser(supabase, user.id, {
          loadGeneration: generation,
          expectedGeneration: generation,
          caller: "prop-firm-page",
        })
        if (cancelled || generation !== propFirmLoadGenerationRef.current) return

        propFirmBootstrapRef.current = result.bootstrap
        const snapshot = snapshotPropFirmBootstrapPageData(result.bootstrap)
        setAccounts(snapshot.accounts as PropfirmAccount[])
        setPayoutCyclesByAccountId(snapshot.payoutCyclesByAccountId)
        setAccountAchievements(snapshot.achievements)
        setTrades(snapshot.trades)
        setAccountsLoadError(null)
        clearPropFirmForceLegacySession()
        setPropFirmUseLegacy(false)
        void maybeRevalidatePropFirmBootstrap(supabase, user.id)
      } catch (err) {
        if (cancelled || generation !== propFirmLoadGenerationRef.current) return
        if (err instanceof PropFirmBootstrapStaleError) return
        if (isPropFirmLegacyFallbackError(err)) {
          logPropFirmLegacyFallback(
            err,
            isPropFirmRpcUnavailable(err) ? "unavailable" : "execution"
          )
          fallbackToLegacy = true
          propFirmBootstrapRef.current = null
          writePropFirmForceLegacySession()
          setPropFirmUseLegacy(true)
          setAccountsLoadError(null)
          return
        }
        console.error("[prop-firm-v2] bootstrap failed", err)
        setAccountsLoadError("We couldn't load your prop firm accounts. Please try again.")
      } finally {
        if (!cancelled && generation === propFirmLoadGenerationRef.current) {
          setLoadingPayoutHistory(false)
          setLoadingAccountAchievements(false)
          setLoadingTrades(false)
          if (!fallbackToLegacy) {
            setAccountsLoaded(true)
          }
        }
      }
    }

    void loadPropFirmV2()
    return () => {
      cancelled = true
    }
  }, [
    propFirmV2Active,
    planChecked,
    hasProAccess,
    user?.id,
    propFirmBootstrapInvalidateEpoch,
  ])

  useEffect(() => {
    if (propFirmV2Active) return
    if (!planChecked || !hasProAccess) return
    void loadAccounts()
  }, [planChecked, hasProAccess, loadAccounts, propFirmV2Active])

  useEffect(() => {
    if (!propFirmV2Active) return
    if (!planChecked || !hasProAccess) return
    if (!propFirmBootstrapRef.current) return

    const accountIds = isAllAccountsView
      ? accounts.map((account) => account.id)
      : selectedAccount
        ? [selectedAccount.id]
        : []

    if (accountIds.length === 0) {
      setAccountAchievements([])
      setTrades([])
      return
    }

    const snapshot = snapshotPropFirmBootstrapPageData(
      propFirmBootstrapRef.current,
      accountIds
    )
    setAccountAchievements(snapshot.achievements)
    setTrades(snapshot.trades)
  }, [
    propFirmV2Active,
    planChecked,
    hasProAccess,
    isAllAccountsView,
    selectedAccount,
    accounts,
  ])

  useEffect(() => {
    if (propFirmV2Active) return
    if (!planChecked || !hasProAccess) return
    if (!accountsLoaded || fundedAccounts.length === 0) {
      setPayoutCyclesByAccountId({})
      return
    }

    let cancelled = false

    async function loadFundedPayoutCycles() {
      setLoadingPayoutHistory(true)
      try {
        if (isDemoUserId(user?.id)) {
          if (!cancelled) {
            setPayoutCyclesByAccountId(
              getDemoPayoutCyclesByAccountId(
                fundedAccounts.map((account) => String(account.id))
              )
            )
          }
          return
        }

        const cyclesByAccountId = await fetchPayoutCycleHistoryByAccountIds(
          supabase,
          fundedAccounts.map((account) => String(account.id))
        )
        if (!cancelled) setPayoutCyclesByAccountId(cyclesByAccountId)
      } finally {
        if (!cancelled) setLoadingPayoutHistory(false)
      }
    }

    void loadFundedPayoutCycles()
    return () => {
      cancelled = true
    }
  }, [planChecked, hasProAccess, accountsLoaded, fundedAccounts, user?.id, propFirmV2Active])

  useEffect(() => {
    if (propFirmV2Active) return
    if (!planChecked || !hasProAccess || !user?.id) return

    const accountIds = isAllAccountsView
      ? accounts.map((account) => account.id)
      : selectedAccount
        ? [selectedAccount.id]
        : []

    if (accountIds.length === 0) {
      setAccountAchievements([])
      return
    }

    let cancelled = false

    async function loadAccountAchievements() {
      setLoadingAccountAchievements(true)
      try {
        const rows = await fetchAchievementsForAccounts(
          supabase,
          user.id,
          accountIds
        )
        if (!cancelled) setAccountAchievements(rows)
      } finally {
        if (!cancelled) setLoadingAccountAchievements(false)
      }
    }

    void loadAccountAchievements()
    return () => {
      cancelled = true
    }
  }, [
    accounts,
    hasProAccess,
    isAllAccountsView,
    planChecked,
    selectedAccount,
    user?.id,
    propFirmV2Active,
  ])

  useEffect(() => {
    if (propFirmV2Active) return
    if (!planChecked || !hasProAccess) return

    const accountIds = (
      isAllAccountsView
        ? accounts.map((account) => String(account.id))
        : selectedAccount
          ? [String(selectedAccount.id)]
          : []
    )

    let cancelled = false

    if (accountIds.length === 0) {
      setTrades([])
      return
    }

    setTrades([])

    async function loadTrades() {
      setLoadingTrades(true)
      try {
        if (isDemoUserId(user?.id)) {
          if (!cancelled) setTrades(getDemoPropfirmTrades(accountIds))
          return
        }

        const { data, error } = await supabase
          .from("trades")
          .select(PROPFIRM_TRADE_FIELDS)
          .in("account_id", accountIds)
          .order("trade_date", { ascending: true })
          .order("entry_time", { ascending: true })

        if (cancelled) return
        if (error) {
          console.error(error)
          return
        }

        setTrades(data || [])
      } finally {
        if (!cancelled) setLoadingTrades(false)
      }
    }

    void loadTrades()
    return () => {
      cancelled = true
    }
  }, [
    isAllAccountsView,
    selectedAccount,
    accounts,
    planChecked,
    hasProAccess,
    user?.id,
    propFirmV2Active,
  ])

  async function handlePayoutSetupSubmit(values: PayoutSetupValues) {
    if (isExploreWriteBlocked()) {
      requestDemoSignup("save")
      return
    }
    if (!selectedAccount) return

    const balanceBeforePayout = lifetimeTrailingMetrics.currentBalance
    const drawdownFloorAfterPayout = computePayoutDrawdownFloor(
      values.drawdownBehavior,
      startingBalance,
      cycleTrailingMetrics,
      Number(selectedAccount.max_drawdown) || 0
    )
    const nextCycleNumber =
      activePayoutCycle?.cycle_number != null
        ? activePayoutCycle.cycle_number + 1
        : 1

    // Stash only — do not write the payout until the achievement is created.
    setPendingPropFirmPayout({
      accountId: String(selectedAccount.id),
      input: {
        balanceAfterPayout: values.balanceAfterPayout,
        payoutAmount: values.payoutAmount,
        drawdownBehavior: values.drawdownBehavior,
        drawdownFloorAfterPayout,
        balanceBeforePayout,
        rememberDrawdownBehavior: values.rememberDrawdownBehavior,
      },
      nextCycleNumber,
    })

    setPayoutSetupOpen(false)
    setActiveMilestoneKind("payout")
    setAchievementUploadInitial(
      buildPropFirmMilestoneAchievementInitials("payout", selectedAccount, {
        payoutAmount: values.payoutAmount,
      })
    )
    setAchievementUploadOpen(true)
  }

  function openPassEvalWorkflow() {
    if (isExploreWriteBlocked()) {
      requestDemoSignup("save")
      return
    }
    if (!selectedAccount) return
    setPendingPropFirmPayout(null)
    setEvalContinuanceAccount(selectedAccount)
    setActiveMilestoneKind("passed_eval")
    setAchievementUploadInitial(
      buildPropFirmMilestoneAchievementInitials("passed_eval", selectedAccount)
    )
    setAchievementUploadOpen(true)
  }

  function handleAchievementUploadClose() {
    setAchievementUploadOpen(false)
    if (activeMilestoneKind === "passed_eval") {
      setEvalContinuanceAccount(null)
    }
    // Abandon any uncommitted payout when the user cancels/closes.
    setPendingPropFirmPayout(null)
    setActiveMilestoneKind(null)
    setAchievementUploadInitial(undefined)
  }

  async function handlePropFirmPayoutRecorded(payload: {
    cycle: AccountPayoutCycle
    accountPreferences: RecordAccountPayoutResult["accountPreferences"]
    pending: PendingPropFirmPayoutRecord
  }) {
    const { cycle, accountPreferences, pending } = payload
    const accountId = pending.accountId

    setPayoutCyclesByAccountId((previous) => {
      const previousCycles = previous[accountId] ?? []
      const previousActive = selectActivePayoutCycle(previousCycles)
      return {
        ...previous,
        [accountId]: applyRecordedPayoutToHistory(
          previousCycles,
          previousActive,
          cycle,
          {
            amount: pending.input.payoutAmount,
            balanceBefore: pending.input.balanceBeforePayout,
            balanceAfter: pending.input.balanceAfterPayout,
            drawdownBehavior: pending.input.drawdownBehavior,
            drawdownFloor: pending.input.drawdownFloorAfterPayout,
            recordedAt: cycle.started_at,
            cycleNumber: pending.nextCycleNumber,
          }
        ),
      }
    })

    if (accountPreferences) {
      setAccounts((prev) =>
        prev.map((acc) =>
          String(acc.id) === accountId
            ? {
                ...acc,
                payout_drawdown_behavior:
                  accountPreferences.payout_drawdown_behavior,
                remember_payout_drawdown_behavior:
                  accountPreferences.remember_payout_drawdown_behavior,
              }
            : acc
        )
      )
    }

    setPendingPropFirmPayout(null)

    if (user?.id) {
      const accountIds = isAllAccountsView
        ? accounts.map((account) => account.id)
        : selectedAccount
          ? [selectedAccount.id]
          : [accountId]
      const rows = await fetchAchievementsForAccounts(
        supabase,
        user.id,
        accountIds
      )
      setAccountAchievements(rows)
    }

    showPopup({ type: "success", message: "Payout recorded" })
  }

  async function handleAchievementSaved() {
    const shouldOpenContinuance =
      activeMilestoneKind === "passed_eval" && evalContinuanceAccount != null

    setActiveMilestoneKind(null)
    setAchievementUploadInitial(undefined)
    setPendingPropFirmPayout(null)

    if (shouldOpenContinuance) {
      setEvalContinuanceOpen(true)
    }
  }

  function closeEvalMilestoneFlow() {
    if (evalContinuanceBusy) return
    setEvalContinuanceOpen(false)
    setGraduateFundedEditorOpen(false)
    setEvalContinuanceAccount(null)
  }

  function handleOpenGraduateFundedSetup() {
    setEvalContinuanceOpen(false)
    setGraduateFundedEditorOpen(true)
  }

  async function handleGraduateFundedSave(account: CreateTradingAccountPayload) {
    if (isExploreWriteBlocked()) {
      requestDemoSignup("save")
      return
    }
    if (!user?.id || !evalContinuanceAccount) return

    setEvalContinuanceBusy(true)
    try {
      const {
        account: funded,
        error,
        purchaseExpenseWarning,
      } = await graduatePropFirmEvalToFunded(
        supabase,
        user.id,
        evalContinuanceAccount,
        {
          name: account.name,
          size: account.size,
          id: account.id,
          category: "Prop Firm",
          mode: resolveAccountModeForSave("Prop Firm", "Funded"),
          rules: account.rules,
          purchaseCost: account.purchaseCost,
          purchaseDate: account.purchaseDate,
        }
      )
      if (error || !funded) {
        console.error(error ?? "Failed to graduate account")
        showPopup({
          type: "error",
          message: "Couldn't set up funded account. Please try again.",
        })
        return
      }

      const evalId = String(evalContinuanceAccount.id)
      const { data: evalRow } = await supabase
        .from("accounts")
        .select("*")
        .eq("id", evalId)
        .maybeSingle()
      setAccounts((previous) => {
        const next = previous.map((row) =>
          String(row.id) === evalId && evalRow
            ? tradingListItemToPropfirmAccount(
                mapTradingAccountRow(evalRow as Record<string, unknown>),
                row
              )
            : row
        )
        return [...next, tradingListItemToPropfirmAccount(funded)]
      })
      setAccountFilter(String(funded.id))
      invalidateAccountsCache(user.id)
      invalidateBackendV2FinancialCaches(user.id, [
        "prop_firm_bootstrap",
        "expenses",
        "withdrawals_ledger",
      ])
      propFirmBootstrapRef.current = null
      closeEvalMilestoneFlow()
      showPopup({
        type: purchaseExpenseWarning ? "error" : "success",
        message: purchaseExpenseWarning ?? "Funded account created",
      })
    } finally {
      setEvalContinuanceBusy(false)
    }
  }

  const milestoneUploadConfig = activeMilestoneKind
    ? propFirmMilestoneUploadConfig(activeMilestoneKind)
    : propFirmMilestoneUploadConfig("payout")

  function openPayoutHistory() {
    setPayoutHistoryOpen(true)
  }

  function openPayoutWorkflow() {
    setPayoutSetupOpen(false)
    setPayoutModalOpen(true)
  }

  function closePayoutWorkflow() {
    setPayoutModalOpen(false)
    setPayoutSetupOpen(false)
  }

  function handlePayoutConfirmContinue() {
    setPayoutModalOpen(false)
    setPayoutSetupKey((key) => key + 1)
    setPayoutSetupOpen(true)
  }

  if (!planChecked) {
    return (
      <PropfirmPageShell>
        {showsEntitlementVerification && entitlementStatus === "error" ? (
          <EntitlementStatusNotice
            status="error"
            onRetry={() => void refreshEntitlement()}
            className="mx-auto max-w-lg"
          />
        ) : (
          <SkeletonAnalyticsPage />
        )}
      </PropfirmPageShell>
    )
  }

  if (!hasProAccess) {
    return (
      <PropfirmPageShell>
        <div className="mx-auto max-w-lg space-y-4 py-4">
          <TraxProFeaturePreviewCard
            variant="page"
            showBackLink
            title="Advanced Prop Firm Analytics"
            message="Payout cycles, prop rules, and portfolio metrics require TraxPro. Preview the Prop Firm Expense Tracker with sample data to explore related TraxPro tooling."
            feature="prop_firm"
            testId="propfirm.analytics.gate"
          />
          <p className="text-center text-sm text-[color:var(--tt-text-secondary)]">
            <Link href="/prop-firm-expenses" className="text-[color:var(--tt-text-link)] hover:underline">
              Open Expense Tracker
            </Link>{" "}
            to preview sample evaluations and payouts (iOS parity).
          </p>
        </div>
      </PropfirmPageShell>
    )
  }

  const isEmptyAccounts =
    accountsLoaded && accounts.length === 0 && !accountsLoadError
  const showAccountsLoadError =
    accountsLoaded && accounts.length === 0 && !!accountsLoadError

  const drawdownUsed = cycleTrailingMetrics.maxDrawdownUsed
  const { progressPercent, ddPercent } = cycleProgress
  const maxDdLimit = Number(selectedAccount?.max_drawdown) || 0
  const dailyDrawdownBreached =
    worstDailyLossUsed > Number(selectedAccount?.daily_drawdown)
  const winningDaysRequired =
    selectedAccount?.winning_days != null &&
    selectedAccount.winning_days !== "" &&
    Number(selectedAccount.winning_days) > 0
  const consistencyRequired = cycleConsistencyMetrics.ruleActive
  const winningDaysTargetMet =
    !winningDaysRequired ||
    winningDays >= Number(selectedAccount?.winning_days)

  const payoutQualificationInput = {
    cycleProgress,
    dailyDrawdownBreached,
    winningDaysRequired,
    winningDaysTargetMet,
    consistencyRequired,
    consistencyMet: cycleConsistencyMetrics.isConsistent,
  }

  const evalDisplayStatus = isEvalAccountSelected
    ? computePropfirmEvalDisplayStatus(cycleProgress)
    : null

  const fundedDisplayStatus = isFundedAccountSelected
    ? computePropfirmFundedDisplayStatus(payoutQualificationInput)
    : null

  const desktopWarnings: string[] = []
  if (
    showAccountDashboard &&
    maxDdLimit > 0 &&
    cycleTrailingMetrics.breachedTrailingDD
  ) {
    desktopWarnings.push(
      "Trailing max drawdown breached (balance below drawdown floor)"
    )
  }
  if (showAccountDashboard && dailyDrawdownBreached) {
    desktopWarnings.push("Daily drawdown exceeded")
  }

  let desktopStatusLabel = "Active"
  let desktopStatusTone: PropFirmDesktopModel["statusTone"] = "warn"
  if (isEvalAccountSelected && evalDisplayStatus) {
    desktopStatusLabel = evalDisplayStatus
    desktopStatusTone =
      evalDisplayStatus === "PASSED"
        ? "good"
        : evalDisplayStatus === "FAILED"
          ? "bad"
          : "warn"
  } else if (isFundedAccountSelected) {
    if (fundedDisplayStatus === "FAILED") {
      desktopStatusLabel = "Failed"
      desktopStatusTone = "bad"
    } else if (fundedDisplayStatus === "PAYOUT_READY") {
      desktopStatusLabel = "Payout Ready"
      desktopStatusTone = "good"
    } else {
      desktopStatusLabel = "Active"
      desktopStatusTone = "neutral"
    }
  }

  const desktopModel: PropFirmDesktopModel | null =
    showAccountDashboard && selectedAccount
      ? {
          accountName: selectedAccount.name?.trim() || "Account",
          sizeLabel:
            startingBalance > 0 ? formatPropfirmUsd(startingBalance) : "—",
          phase: isFundedAccountSelected ? "Funded" : "Eval",
          balanceLabel: formatPropfirmUsd(displayCurrentBalance),
          cyclePnl: cyclePnL,
          lifetimePnl: lifetimeTotalPnL,
          statusLabel: desktopStatusLabel,
          statusTone: desktopStatusTone,
          profitTarget: Number(selectedAccount.profit_target) || 0,
          progressPercent,
          profitPassed: cycleProgress.isPassed,
          maxDdLimit,
          drawdownUsed,
          distanceToDD: cycleTrailingMetrics.distanceToDD,
          ddPercent,
          distanceDanger: cycleProgress.distanceDanger,
          trailingBreached: cycleTrailingMetrics.breachedTrailingDD,
          drawdownFloor: cycleTrailingMetrics.drawdownFloor,
          dailyLimit: Number(selectedAccount.daily_drawdown) || 0,
          dailyBreached: dailyDrawdownBreached,
          worstDailyLossUsed,
          todayPnl: lifetimeDailyMetrics.todayPnL,
          worstDay: lifetimeDailyMetrics.worstDay,
          consistencyRequired,
          consistencyMet: cycleConsistencyMetrics.isConsistent,
          consistencyRuleLabel: consistencyRequired
            ? `${selectedAccount.consistency}%`
            : null,
          biggestWin: cycleConsistencyMetrics.biggestWin,
          allowedMax: cycleConsistencyMetrics.allowedMax,
          winningDaysRequired,
          winningDays,
          winningDaysTarget: Number(selectedAccount.winning_days) || 0,
          winningDaysMet: winningDaysTargetMet,
          winningDayThresholdLabel:
            selectedAccount.winning_days != null &&
            selectedAccount.winning_days !== ""
              ? selectedAccount.winning_day_threshold
                ? `$${selectedAccount.winning_day_threshold}`
                : "Any positive day"
              : null,
          isFunded: isFundedAccountSelected,
          payoutReady: fundedDisplayStatus === "PAYOUT_READY",
          payoutFailed: fundedDisplayStatus === "FAILED",
          payoutCount: payoutSummary.count,
          payoutTotalLabel: formatPropfirmUsd(payoutSummary.totalAmount),
          payoutHistory: completedPayoutHistory.map((payout) => ({
            id: payout.id,
            dateLabel: formatPayoutHistoryDate(payout.ended_at),
            amountLabel: formatPropfirmUsd(payout.payout_amount ?? 0),
          })),
          dailyRows: lifetimeDailyRows,
          warnings: desktopWarnings,
        }
      : null

  const renderAccountSelector = () => (
    <CustomSelect
      value={accountFilter}
      onChange={(value) => {
        if (value === MANAGE_ACCOUNTS_VALUE) {
          if (isExploreWriteBlocked()) {
            requestDemoSignup("save")
            return
          }
          navigateToManageAccounts(router)
          return
        }
        if (value === "__divider__") return
        setAccountFilter(value)
      }}
      placeholder="Select Account"
      options={accountSelectOptions}
      triggerClassName={`${ACCOUNT_DROPDOWN_TRIGGER_COMPACT_CLASS} tt-propfirm-v2-toolbar-select max-lg:h-11 max-lg:min-h-11`}
      menuClassName={`${SELECT_MENU_CLASS} tt-propfirm-account-menu`}
    />
  )

  const renderDesktopActions = () => (
    <>
      {!isEvalAccountSelected && showPayoutHistoryButton ? (
        <button
          type="button"
          onClick={openPayoutHistory}
          className="shrink-0 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-gray-200 transition hover:bg-white/10 md:px-3 md:text-sm"
        >
          Payouts
        </button>
      ) : null}
      {showPassEvalControls ? (
        <button
          type="button"
          onClick={openPassEvalWorkflow}
          className="shrink-0 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 text-xs font-semibold text-blue-300 transition hover:bg-blue-500/20 md:px-3.5 md:text-sm"
        >
          Pass Evaluation
        </button>
      ) : null}
      {showPayoutControls ? (
        <button
          type="button"
          onClick={openPayoutWorkflow}
          className="shrink-0 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20 md:px-3.5 md:text-sm"
        >
          Record Payout
        </button>
      ) : null}
    </>
  )

  const renderPropFirmEmpty = () => {
    if (showAccountsLoadError) {
      return (
        <EmptyState
          title="Unable to Load Accounts"
          description={accountsLoadError ?? undefined}
          action={
            <button
              type="button"
              onClick={() => void loadAccounts()}
              className="inline-flex items-center justify-center rounded-lg bg-blue-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-600"
            >
              Retry
            </button>
          }
        />
      )
    }
    if (isEmptyAccounts) {
      return (
        <EmptyState
          title="No Prop Firm Accounts"
          description="You don't have any Prop Firm accounts yet. Create one in Settings to start tracking rule progress."
          action={
            <Link
              href="/settings#trading-accounts"
              className="inline-flex items-center justify-center rounded-lg bg-blue-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-600"
            >
              Create Prop Firm Account
            </Link>
          }
        />
      )
    }
    if (!showAccountDashboard && !isAllAccountsView) {
      return (
        <EmptyState
          title="Select an Account"
          description="Choose a prop firm account above to view drawdown room, rule status, and daily performance."
          className="py-8"
        />
      )
    }
    return null
  }

  const renderDailyPerformanceCard = () => (
    <section className="tt-propfirm-v2-card p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div>
          <h2 className="tt-propfirm-v2-section-title">Daily performance</h2>
          <p className="tt-propfirm-v2-muted mt-0.5 text-xs md:text-sm">
            Lifetime, aggregated by trading day
            {isAllAccountsView ? " (all accounts)" : ""}
          </p>
        </div>
        <span className="shrink-0 text-xs font-medium tabular-nums text-[var(--tt-text-muted)]">
          {lifetimeDailyRows.length} days
        </span>
      </div>
      <div className="max-h-64 space-y-0 overflow-y-auto text-sm">
        {lifetimeDailyRows.length > 0 ? (
          lifetimeDailyRows.map(([date, pnl]) => (
            <div
              key={date}
              className="flex items-center justify-between gap-3 border-b border-[var(--tt-border)] py-2 last:border-0"
            >
              <span className="text-[var(--tt-text-muted)]">{date}</span>
              <SignedFinancialText
                value={pnl}
                format={(amount) =>
                  formatPnlCurrency(amount, {
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 2,
                  })
                }
                className="font-semibold tabular-nums"
              />
            </div>
          ))
        ) : (
          <p className="py-6 text-center text-sm text-[var(--tt-text-muted)]">
            No daily performance yet.
          </p>
        )}
      </div>
    </section>
  )

  return (
    <PropfirmPageShell>
      <FeedbackModal {...feedbackModalProps} />

        <PropFirmPayoutHistoryModal
          open={payoutHistoryOpen}
          onClose={() => setPayoutHistoryOpen(false)}
          subtitle={payoutHistorySubtitle}
          payouts={completedPayoutHistory}
          achievements={visibleAccountAchievements}
          showAccountNames={isAllAccountsView}
          loading={loadingPayoutHistory || loadingAccountAchievements}
        />

        <Modal
          open={payoutModalOpen}
          onClose={closePayoutWorkflow}
          title="Record Payout"
          size="sm"
          footer={
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={closePayoutWorkflow}
                className="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-gray-200 transition hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handlePayoutConfirmContinue}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-500"
              >
                Continue
              </button>
            </div>
          }
        >
          <p className={`text-sm leading-relaxed ${PROPFIRM_MODAL_MUTED}`}>
            Recording a payout will begin a new payout cycle. Historical trades
            and lifetime statistics will remain unchanged. Current payout cycle
            progress will reset.
          </p>
        </Modal>

        <PayoutSetupModal
          key={payoutSetupKey}
          open={payoutSetupOpen}
          onClose={() => {
            setPayoutSetupOpen(false)
          }}
          onSubmit={handlePayoutSetupSubmit}
          busy={false}
          accountBaseBalance={startingBalance}
          balanceBeforePayout={lifetimeTrailingMetrics.currentBalance}
          defaultDrawdownBehavior={resolveDefaultPayoutDrawdownBehavior(
            selectedAccount,
            activePayoutCycle
          )}
          defaultRememberDrawdownBehavior={
            selectedAccount?.remember_payout_drawdown_behavior ?? false
          }
        />

        <AchievementUploadModal
          open={achievementUploadOpen}
          onClose={handleAchievementUploadClose}
          onComposeDismissed={() => setAchievementUploadOpen(false)}
          userId={user?.id ?? null}
          initialValues={achievementUploadInitial}
          onSaved={handleAchievementSaved}
          pendingPropFirmPayout={pendingPropFirmPayout}
          onPropFirmPayoutRecorded={handlePropFirmPayoutRecorded}
          deferPassedEvalContinuance={activeMilestoneKind === "passed_eval"}
          lockAchievementType={milestoneUploadConfig.lockAchievementType}
          dialogTitle={milestoneUploadConfig.dialogTitle}
          dialogSubtitle={milestoneUploadConfig.dialogSubtitle}
          saveLabel={milestoneUploadConfig.saveLabel}
        />

        <PropFirmEvalContinuanceModal
          open={evalContinuanceOpen}
          account={evalContinuanceAccount}
          busy={evalContinuanceBusy}
          onClose={closeEvalMilestoneFlow}
          onSetUpFundedAccount={handleOpenGraduateFundedSetup}
        />

        <CreateAccountModal
          open={graduateFundedEditorOpen}
          onClose={() => {
            if (!evalContinuanceBusy) {
              setGraduateFundedEditorOpen(false)
              setEvalContinuanceOpen(true)
            }
          }}
          initialAccount={
            evalContinuanceAccount
              ? buildCreateFundedAccountFormInitial(evalContinuanceAccount)
              : null
          }
          onSave={handleGraduateFundedSave}
          dialogTitle="Set Up Funded Account"
          dialogSubtitle="Evaluation history stays on your eval account. Configure your funded account and rules below."
          saveLabel="Create Funded Account"
          lockCategory="Prop Firm"
          lockMode="Funded"
        />

        {loadingTrades ? (
          <>
            <div className="md:hidden">
              <SkeletonAnalyticsPage />
            </div>
            <div className="hidden md:block tt-propfirm-desktop">
              <PropFirmDesktopHeader
                selector={renderAccountSelector()}
                actions={renderDesktopActions()}
              />
              <PropFirmDesktopSkeleton />
            </div>
          </>
        ) : (
          <>
            <div className="md:hidden">
              <MobileWebPropFirmSurface
                model={desktopModel}
                selector={renderAccountSelector()}
                actions={renderDesktopActions()}
                equity={
                  showAccountDashboard ? (
                    <PropFirmEquityCurveCard data={equityCurveData} />
                  ) : null
                }
                trailing={cycleTrailingMetrics}
                startingBalance={startingBalance}
                dailyRows={lifetimeDailyRows}
                empty={renderPropFirmEmpty()}
              />
            </div>
            <div className="hidden md:block min-w-0">
              {desktopModel ? (
                <PropFirmDesktopView
                  model={desktopModel}
                  selector={renderAccountSelector()}
                  actions={renderDesktopActions()}
                  equity={<PropFirmEquityCurveCard data={equityCurveData} />}
                />
              ) : isAllAccountsView && accounts.length > 0 ? (
                <PropFirmPortfolioView
                  accounts={accounts}
                  selector={renderAccountSelector()}
                  actions={renderDesktopActions()}
                  expenseAnalytics={portfolioExpenseAnalytics}
                  expenseLoading={portfolioExpenseLoading}
                  onSelectAccount={setAccountFilter}
                  dailySection={renderDailyPerformanceCard()}
                />
              ) : (
                <div className="tt-propfirm-desktop tt-propfirm-v2-stack">
                  <PropFirmDesktopHeader
                    selector={renderAccountSelector()}
                    actions={renderDesktopActions()}
                  />
                  {renderPropFirmEmpty()}
                </div>
              )}
            </div>
          </>
        )}
    </PropfirmPageShell>
  )
}
