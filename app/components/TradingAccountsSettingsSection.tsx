"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import CreateAccountModal, {
  type Props as CreateAccountModalProps,
} from "@/components/CreateAccountModal"
import { FeedbackModal, useFeedbackPopup } from "@/app/components/ui"
import { feedbackPresets } from "@/lib/feedbackPresets"
import { handleSupabaseError } from "@/lib/handleSupabaseError"
import { supabase } from "@/lib/supabaseClient"
import {
  ensureAccountsLoaded,
  getCachedAccounts,
  invalidateAccountsCache,
  subscribeAppDataCache,
} from "@/lib/appDataCache"
import {
  buildTradingAccountManagementRows,
  canUpgradeEvaluationToFunded,
  countDistinctAccountSlots,
  graduateEvalToFunded,
  milestoneAccountFromListItem,
} from "@/lib/accountLifecycle"
import {
  assertCanCreateTradingAccount,
  FREE_PLAN_ACCOUNT_LIMIT,
  FREE_PLAN_ACCOUNT_LIMIT_MESSAGE,
  insertTradingAccount,
  mapTradingAccountRow,
  setTradingAccountFilterVisibility,
  tradingAccountToFormValues,
  updateTradingAccount,
  updateTradingAccountNote,
  matchesTradingAccountSearch,
  type TradingAccountListItem,
} from "@/lib/tradingAccounts"
import { buildCreateFundedAccountFormInitial } from "@/lib/propfirmMilestones"
import { resolveAccountModeForSave } from "@/lib/createAccountForm"
import { useFreePlanAccountSlotSelection } from "@/app/components/FreePlanAccountSlotShell"
import { useUserProfile } from "@/lib/useUserProfile"
import { useProGate } from "@/lib/useProGate"
import { knownTraxProActiveForPreflight } from "@/lib/billingEntitlement"
import { fetchAccountPurchaseCostInput } from "@/lib/propFirmExpenses"
import TradingAccountSettingsRow from "@/app/components/settings/TradingAccountSettingsRow"
import {
  SETTINGS_V2_BTN_PRIMARY,
  SETTINGS_V2_BTN_SECONDARY,
  SETTINGS_V2_CARD,
  SETTINGS_V2_CARD_PAD_COMPACT,
  SETTINGS_V2_EMPTY,
  SETTINGS_V2_ERROR,
  SETTINGS_V2_HELP,
  SETTINGS_V2_INPUT,
  SETTINGS_V2_PROFILE_CARD,
  SETTINGS_V2_PROFILE_FORM,
  SETTINGS_V2_PROFILE_INLINE_ACTIONS,
} from "@/app/components/settings/settingsV2Chrome"

const ACCOUNTS_PAGE_SIZE = 5

function mapCachedAccountRows(rows: any[]): TradingAccountListItem[] {
  return rows.map((row) =>
    mapTradingAccountRow(row as Record<string, unknown>)
  )
}

function sortAccountsForDisplay(
  accounts: TradingAccountListItem[]
): TradingAccountListItem[] {
  return [...accounts].sort((a, b) => {
    if (a.show_in_account_dropdowns !== b.show_in_account_dropdowns) {
      return a.show_in_account_dropdowns ? -1 : 1
    }
    return a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  })
}

type CreateAccountSavePayload = Parameters<CreateAccountModalProps["onSave"]>[0]

type Props = {
  userId: string | undefined
  isPro: boolean
  /** Settings Web V2 semantic surfaces (IMP-16D). */
  presentation?: "settings-v2" | "legacy"
}

export default function TradingAccountsSettingsSection({
  userId,
  isPro,
  presentation = "settings-v2",
}: Props) {
  const { showPopup, feedbackModalProps } = useFeedbackPopup()
  const { profile } = useUserProfile()
  const freePlanSlots = useFreePlanAccountSlotSelection()
  const { presentLimit, fromError, enforceFreeLimits, access } = useProGate(profile)
  const [accounts, setAccounts] = useState<TradingAccountListItem[]>([])
  const [loading, setLoading] = useState(Boolean(userId))
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [creating, setCreating] = useState(false)
  const [editModalAccount, setEditModalAccount] =
    useState<TradingAccountListItem | null>(null)
  const [editPurchaseCost, setEditPurchaseCost] = useState("")
  const [editPurchaseDate, setEditPurchaseDate] = useState("")
  const [savingEdit, setSavingEdit] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [page, setPage] = useState(0)
  const [noteEditingAccount, setNoteEditingAccount] =
    useState<TradingAccountListItem | null>(null)
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null)
  const [graduateEvalAccount, setGraduateEvalAccount] =
    useState<TradingAccountListItem | null>(null)
  const [graduating, setGraduating] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const useV2 = presentation === "settings-v2"

  const logicalSlotCount = useMemo(
    () => countDistinctAccountSlots(accounts),
    [accounts]
  )

  const graduateFormValues = useMemo(() => {
    if (!graduateEvalAccount) return null
    const initial = buildCreateFundedAccountFormInitial(
      milestoneAccountFromListItem(graduateEvalAccount)
    )
    return {
      ...initial,
      purchaseCost: "",
      purchaseDate: "",
    }
  }, [graduateEvalAccount])

  const canCreateMore =
    isPro ||
    !enforceFreeLimits ||
    logicalSlotCount < FREE_PLAN_ACCOUNT_LIMIT

  const editFormValues = useMemo(
    () =>
      editModalAccount
        ? {
            ...tradingAccountToFormValues(editModalAccount),
            purchaseCost: editPurchaseCost,
            purchaseDate: editPurchaseDate,
          }
        : null,
    [editModalAccount, editPurchaseCost, editPurchaseDate]
  )

  useEffect(() => {
    if (!userId || !editModalAccount) {
      setEditPurchaseCost("")
      setEditPurchaseDate("")
      return
    }
    let cancelled = false
    void fetchAccountPurchaseCostInput(
      supabase,
      userId,
      editModalAccount.id
    ).then((value) => {
      if (!cancelled) {
        setEditPurchaseCost(value.cost)
        setEditPurchaseDate(value.purchaseDate)
      }
    })
    return () => {
      cancelled = true
    }
  }, [userId, editModalAccount])

  const filteredAccounts = useMemo(() => {
    const sorted = sortAccountsForDisplay(accounts)
    const q = searchQuery.trim()
    if (!q) return sorted
    return sorted.filter((account) => matchesTradingAccountSearch(account, q))
  }, [accounts, searchQuery])

  const filteredManagementRows = useMemo(
    () => buildTradingAccountManagementRows(filteredAccounts),
    [filteredAccounts]
  )

  const pageCount = Math.max(
    1,
    Math.ceil(filteredManagementRows.length / ACCOUNTS_PAGE_SIZE)
  )
  const safePage = Math.min(page, pageCount - 1)
  const pageStart = safePage * ACCOUNTS_PAGE_SIZE
  const paginatedRows = filteredManagementRows.slice(
    pageStart,
    pageStart + ACCOUNTS_PAGE_SIZE
  )
  const rangeStart =
    filteredManagementRows.length === 0 ? 0 : pageStart + 1
  const rangeEnd = Math.min(
    pageStart + ACCOUNTS_PAGE_SIZE,
    filteredManagementRows.length
  )

  useEffect(() => {
    setPage(0)
  }, [searchQuery])

  const refreshAccounts = useCallback(
    async (options?: { force?: boolean }) => {
      if (!userId) return

      const cached = getCachedAccounts(userId)
      if (cached && !options?.force) {
        setAccounts(mapCachedAccountRows(cached))
        setLoading(false)
        return
      }

      if (!cached) setLoading(true)
      setLoadError(null)
      try {
        const rows = await ensureAccountsLoaded(supabase, userId, options)
        setAccounts(mapCachedAccountRows(rows))
      } catch (error) {
        console.error(error)
        const message = handleSupabaseError(error)
        setLoadError(message)
        showPopup({ type: "error", message })
      } finally {
        setLoading(false)
      }
    },
    [userId, showPopup]
  )

  function invalidateAccountCaches() {
    if (!userId) return
    invalidateAccountsCache(userId)
  }

  useEffect(() => {
    if (!userId) {
      setAccounts([])
      setLoading(false)
      return
    }

    const cached = getCachedAccounts(userId)
    if (cached) {
      setAccounts(mapCachedAccountRows(cached))
      setLoading(false)
    }

    void refreshAccounts({ force: true })

    return subscribeAppDataCache(() => {
      const next = getCachedAccounts(userId)
      if (next) {
        setAccounts(mapCachedAccountRows(next))
        return
      }
      void refreshAccounts()
    })
  }, [userId, refreshAccounts])

  async function handleToggleFilterVisibility(account: TradingAccountListItem) {
    if (!userId || togglingId) return
    const nextVisible = !account.show_in_account_dropdowns
    setTogglingId(account.id)
    const { error } = await setTradingAccountFilterVisibility(
      supabase,
      account.id,
      nextVisible
    )
    setTogglingId(null)

    if (error) {
      console.error(error)
      showPopup({ type: "error", message: handleSupabaseError(error) })
      return
    }

    setAccounts((prev) =>
      prev.map((a) =>
        a.id === account.id
          ? { ...a, show_in_account_dropdowns: nextVisible }
          : a
      )
    )
    invalidateAccountCaches()
    void refreshAccounts({ force: true })
    showPopup({
      type: "success",
      message: nextVisible
        ? "Account will appear in dashboard and trade filters"
        : "Account hidden from filters (history preserved)",
    })
  }

  async function handleCreateAccountSave(newAccount: CreateAccountSavePayload) {
    if (!userId || creating) return

    setCreating(true)
    const { data: profile } = await supabase
      .from("profiles")
      .select("is_pro, subscription_status")
      .eq("id", userId)
      .maybeSingle()

    const gate = await assertCanCreateTradingAccount(
      supabase,
      userId,
      profile,
      knownTraxProActiveForPreflight(access)
    )
    if (!gate.ok) {
      setCreating(false)
      if (!presentLimit("account_count")) {
        showPopup(feedbackPresets.accountLimit())
      }
      return
    }

    const { account, error, purchaseExpenseWarning } = await insertTradingAccount(
      supabase,
      userId,
      newAccount
    )
    setCreating(false)

    if (error) {
      console.error(error)
      if (fromError(error)) return
      showPopup({
        type: "error",
        message:
          error.message === "An account with this name already exists"
            ? error.message
            : handleSupabaseError(error),
      })
      return
    }

    if (!account) return

    setAccounts((prev) => [...prev, account])
    setShowCreateModal(false)
    invalidateAccountCaches()
    void refreshAccounts({ force: true })
    showPopup({
      type: purchaseExpenseWarning ? "error" : "success",
      message: purchaseExpenseWarning ?? "Account created",
    })
  }

  function openNoteEditor(account: TradingAccountListItem) {
    setNoteEditingAccount({ ...account, note: account.note ?? "" })
  }

  async function handleEditAccountSave(newAccount: CreateAccountSavePayload) {
    if (!userId || !editModalAccount || savingEdit) return

    setSavingEdit(true)
    const { account, error, purchaseExpenseWarning } = await updateTradingAccount(
      supabase,
      userId,
      editModalAccount.id,
      newAccount,
      editModalAccount
    )
    setSavingEdit(false)

    if (error) {
      console.error(error)
      showPopup({
        type: "error",
        message:
          error.message === "An account with this name already exists"
            ? error.message
            : handleSupabaseError(error),
      })
      return
    }

    if (!account) return

    setEditModalAccount(null)
    showPopup({
      type: purchaseExpenseWarning ? "error" : "success",
      message: purchaseExpenseWarning ?? "Account updated",
    })
    invalidateAccountCaches()
    await refreshAccounts({ force: true })
  }

  async function saveNote(account: TradingAccountListItem) {
    if (savingNoteId) return
    const noteVal = account.note ?? ""
    setSavingNoteId(account.id)
    const { error } = await updateTradingAccountNote(
      supabase,
      account.id,
      noteVal
    )
    setSavingNoteId(null)

    if (error) {
      console.error(error)
      showPopup({ type: "error", message: handleSupabaseError(error) })
      return
    }

    setAccounts((prev) =>
      prev.map((a) =>
        a.id === account.id ? { ...a, note: noteVal } : a
      )
    )
    setNoteEditingAccount(null)
    invalidateAccountCaches()
    void refreshAccounts({ force: true })
  }

  async function handleGraduateSave(newAccount: CreateAccountSavePayload) {
    if (!userId || !graduateEvalAccount || graduating) return
    setGraduating(true)
    const { fundedAccount, error, purchaseExpenseWarning } =
      await graduateEvalToFunded(supabase, userId, graduateEvalAccount.id, {
        name: newAccount.name,
        size: newAccount.size,
        id: newAccount.id,
        category: "Prop Firm",
        mode: resolveAccountModeForSave("Prop Firm", "Funded"),
        rules: newAccount.rules,
        purchaseCost: newAccount.purchaseCost,
        purchaseDate: newAccount.purchaseDate,
      })
    setGraduating(false)
    if (error || !fundedAccount) {
      console.error(error)
      showPopup({
        type: "error",
        message: handleSupabaseError(error ?? new Error("Graduation failed")),
      })
      return
    }
    setGraduateEvalAccount(null)
    showPopup({
      type: purchaseExpenseWarning ? "error" : "success",
      message: purchaseExpenseWarning ?? "Funded account created",
    })
    invalidateAccountCaches()
    await refreshAccounts({ force: true })
  }

  const confirmedFree = freePlanSlots?.viewerIsConfirmedFree === true

  function renderAccountCard(
    account: TradingAccountListItem,
    options?: { nested?: boolean }
  ) {
    const nested = options?.nested === true

    return (
      <TradingAccountSettingsRow
        key={account.id}
        account={account}
        nested={nested}
        confirmedFree={confirmedFree}
        togglingId={togglingId}
        noteEditingAccount={noteEditingAccount}
        savingNoteId={savingNoteId}
        canUpgradeToFunded={!nested && canUpgradeEvaluationToFunded(account)}
        onUpgradeToFunded={() => setGraduateEvalAccount(account)}
        onEdit={() => setEditModalAccount(account)}
        onNoteEditor={() => openNoteEditor(account)}
        onToggleFilterVisibility={() => void handleToggleFilterVisibility(account)}
        onNoteChange={(note) =>
          setNoteEditingAccount((prev) =>
            prev ? { ...prev, note } : prev
          )
        }
        onSaveNote={() => noteEditingAccount && void saveNote(noteEditingAccount)}
        onCancelNote={() => setNoteEditingAccount(null)}
      />
    )
  }

  const shellClass = useV2
    ? `${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD_COMPACT} ${SETTINGS_V2_PROFILE_CARD} ${SETTINGS_V2_PROFILE_FORM}`
    : "rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-sm"
  const searchClass = useV2
    ? `${SETTINGS_V2_INPUT} max-w-md`
    : "w-full rounded-xl border border-white/10 bg-black/30 p-3 text-sm text-white placeholder:text-gray-400"
  const paginationBtnClass = useV2
    ? SETTINGS_V2_BTN_SECONDARY
    : "rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"

  return (
    <>
      <section className={shellClass} data-testid="settings.trading-accounts.panel">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            {!isPro && enforceFreeLimits && accounts.length > 0 ? (
              <p className={useV2 ? SETTINGS_V2_HELP : "text-sm text-gray-300"}>
                Slots{" "}
                <span className="font-medium text-foreground">
                  {logicalSlotCount}/{FREE_PLAN_ACCOUNT_LIMIT}
                </span>
                {accounts.length > logicalSlotCount ? (
                  <span className="text-muted-foreground">
                    {" "}
                    · {accounts.length} records incl. archived evals
                  </span>
                ) : null}
              </p>
            ) : null}
            {freePlanSlots?.canReconfigureActiveAccounts ? (
              <button
                type="button"
                className="tt-settings-v2-link-action"
                onClick={() => freePlanSlots.openSelection()}
              >
                Choose accounts for new trades
              </button>
            ) : null}
          </div>
          <div className={useV2 ? SETTINGS_V2_PROFILE_INLINE_ACTIONS : ""}>
            {canCreateMore ? (
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                disabled={creating || !userId}
                className={
                  useV2
                    ? `${SETTINGS_V2_BTN_PRIMARY} px-3 py-2 text-sm`
                    : "rounded-xl border border-blue-500/40 bg-blue-500/15 px-4 py-2.5 text-sm font-medium text-blue-200 transition hover:bg-blue-500/25 disabled:opacity-50"
                }
              >
                Add Account
              </button>
            ) : !isPro && enforceFreeLimits ? (
              <p className={useV2 ? SETTINGS_V2_HELP : "text-sm text-amber-200/90"}>
                {FREE_PLAN_ACCOUNT_LIMIT_MESSAGE}
              </p>
            ) : null}
          </div>
        </div>

        {loadError ? (
          <p className={`mt-4 ${useV2 ? SETTINGS_V2_ERROR : "text-sm text-red-300"}`}>
            {loadError}{" "}
            <button
              type="button"
              className="underline"
              onClick={() => void refreshAccounts({ force: true })}
            >
              Retry
            </button>
          </p>
        ) : null}

        {loading && accounts.length === 0 && !loadError ? (
          <p className={`mt-4 ${useV2 ? SETTINGS_V2_EMPTY : "text-sm text-gray-400"}`}>
            Loading accounts…
          </p>
        ) : !loading && accounts.length === 0 && !loadError ? (
          <p className={`mt-4 ${useV2 ? SETTINGS_V2_EMPTY : "text-sm text-gray-400"}`}>
            No accounts yet.
          </p>
        ) : accounts.length > 0 ? (
          <>
            <label className="mt-2 block">
              <span className="sr-only">Search accounts</span>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search accounts…"
                className={searchClass}
              />
            </label>

            {filteredAccounts.length === 0 ? (
              <p className={`mt-4 ${useV2 ? SETTINGS_V2_EMPTY : "text-sm text-gray-400"}`}>
                No accounts match your search.
              </p>
            ) : (
              <>
                <ul className="tt-settings-v2-account-list mt-3">
                  {paginatedRows.map((row) => {
                    if (row.kind === "standalone") {
                      return (
                        <li key={row.account.id}>{renderAccountCard(row.account)}</li>
                      )
                    }
                    return (
                      <li key={row.funded.id} className="tt-settings-v2-account-list__group">
                        {renderAccountCard(row.funded)}
                        {row.evaluation
                          ? renderAccountCard(row.evaluation, { nested: true })
                          : null}
                      </li>
                    )
                  })}
                </ul>

                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className={useV2 ? SETTINGS_V2_HELP : "text-sm text-gray-400"}>
                    Showing {rangeStart}–{rangeEnd} of {filteredManagementRows.length}
                    <span> · Page {safePage + 1} of {pageCount}</span>
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPage((p) => Math.max(0, p - 1))}
                      disabled={safePage === 0}
                      className={paginationBtnClass}
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPage((p) => Math.min(pageCount - 1, p + 1))
                      }
                      disabled={safePage >= pageCount - 1}
                      className={paginationBtnClass}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </>
            )}
          </>
        ) : null}
      </section>

      <CreateAccountModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSave={(acc) => void handleCreateAccountSave(acc)}
      />
      <CreateAccountModal
        open={editModalAccount != null}
        initialAccount={editFormValues}
        onClose={() => setEditModalAccount(null)}
        onSave={(acc) => void handleEditAccountSave(acc)}
      />
      <CreateAccountModal
        open={graduateEvalAccount != null}
        initialAccount={graduateFormValues}
        onClose={() => setGraduateEvalAccount(null)}
        onSave={(acc) => void handleGraduateSave(acc)}
        dialogTitle="Upgrade to Funded"
        dialogSubtitle="Your evaluation stays read-only with full history. Configure your new funded account below—it uses the same plan slot."
        saveLabel={graduating ? "Creating…" : "Create Funded Account"}
        lockCategory="Prop Firm"
        lockMode="Funded"
      />
      <FeedbackModal {...feedbackModalProps} />
    </>
  )
}
