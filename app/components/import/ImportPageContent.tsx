"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import CsvImportPanel from "@/app/components/CsvImportPanel"
import QuickTradeModal from "@/app/components/QuickTradeModal"
import TradeAccountPicker, {
  type TradeAccountOption,
} from "@/app/components/TradeAccountPicker"
import CreateAccountModal, {
  type Props as CreateAccountModalProps,
} from "@/components/CreateAccountModal"
import { AUTH_PAGE_CONTAINER_CLASS } from "@/lib/authenticatedPageShell"
import {
  CSV_SUPPORT_BROKERS,
  type CsvSupportBroker,
} from "@/lib/csvBrokerHint"
import {
  type CsvImportMethod,
  platformGuidanceFor,
} from "@/lib/csvImportPlatformGuidance"
import { assertRequiredAccountValue } from "@/lib/createAccountForm"
import { knownTraxProActiveForPreflight } from "@/lib/billingEntitlement"
import {
  countTradeEntryEnabledAccounts,
  filterAccountsForTradeEntry,
} from "@/lib/freePlanAccountSlots"
import type { QuickTradeCsvFormPatch } from "@/lib/parseQuickCsvPaste"
import { syncPropFirmAccountPurchaseExpense } from "@/lib/propFirmExpenses"
import { supabase } from "@/lib/supabaseClient"
import {
  FREE_PLAN_ACCOUNT_LIMIT,
  assertCanCreateTradingAccount,
} from "@/lib/tradingAccounts"
import { useProGate } from "@/lib/useProGate"
import { useScrollPageTopOnMount } from "@/lib/useScrollPageTopOnMount"
import { useUserProfile } from "@/lib/UserProfileProvider"
import { FeedbackModal, useFeedbackPopup } from "@/app/components/ui"
import { feedbackPresets, persistentError } from "@/lib/feedbackPresets"

const CSV_INPUT_ID = "import-page-csv-upload"

type CreateAccountSavePayload = Parameters<CreateAccountModalProps["onSave"]>[0]

export default function ImportPageContent() {
  useScrollPageTopOnMount()
  const { user, profile } = useUserProfile()
  const { verifiedTraxPro, access } = useProGate(profile)
  const clientHasProAccess = verifiedTraxPro
  const { showPopup, feedbackModalProps } = useFeedbackPopup()

  const [importMethod, setImportMethod] = useState<CsvImportMethod>("csv")
  const [platform, setPlatform] = useState<CsvSupportBroker>("Tradovate")
  const [accounts, setAccounts] = useState<TradeAccountOption[]>([])
  const [selectedAccount, setSelectedAccount] =
    useState<TradeAccountOption | null>(null)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [canCreateMoreAccounts, setCanCreateMoreAccounts] = useState(true)
  const [showQuickTrade, setShowQuickTrade] = useState(false)
  const [quickTradeInitialPatch, setQuickTradeInitialPatch] =
    useState<QuickTradeCsvFormPatch | null>(null)
  const creatingAccountRef = useRef(false)

  const guidance = useMemo(() => platformGuidanceFor(platform), [platform])

  const csvAccount = selectedAccount
    ? {
        id: selectedAccount.id,
        name: selectedAccount.name,
        size: selectedAccount.size,
        account_number: selectedAccount.account_number ?? null,
        mode: selectedAccount.mode ?? "",
        category: selectedAccount.category ?? null,
      }
    : null

  useEffect(() => {
    async function loadAccounts() {
      if (!user?.id) return

      const { data, error } = await supabase
        .from("accounts")
        .select("*")
        .eq("user_id", user.id)

      if (error) {
        console.error(error)
        return
      }

      const formatted = (data || []).map((acc) => ({
        name: acc.name,
        size: acc.account_size ?? "",
        id: String(acc.id),
        account_number: acc.account_number ?? null,
        mode: acc.mode,
        category: acc.category,
        can_add_trades: acc.can_add_trades,
        is_active: acc.is_active,
      }))

      setAccounts(
        filterAccountsForTradeEntry(formatted).map((acc) => {
          const { can_add_trades: _ignoreAdd, is_active: _ignoreActive, ...account } =
            acc
          void _ignoreAdd
          void _ignoreActive
          return account
        })
      )
      const userIsPro = clientHasProAccess
      setCanCreateMoreAccounts(
        userIsPro ||
          countTradeEntryEnabledAccounts(formatted) < FREE_PLAN_ACCOUNT_LIMIT
      )
    }

    void loadAccounts()
  }, [user?.id, clientHasProAccess])

  const handleCreateAccount = useCallback(
    async (newAccount: CreateAccountSavePayload) => {
      if (creatingAccountRef.current) return
      creatingAccountRef.current = true

      try {
        if (!user?.id) return

        const gate = await assertCanCreateTradingAccount(
          supabase,
          user.id,
          profile,
          knownTraxProActiveForPreflight(access)
        )
        if (!gate.ok) {
          setCanCreateMoreAccounts(false)
          showPopup(feedbackPresets.accountLimit())
          return
        }

        const sizeGate = assertRequiredAccountValue(newAccount.size)
        if (!sizeGate.ok) {
          showPopup(persistentError("Account Value Required", sizeGate.message))
          return
        }

        const { data, error } = await supabase
          .from("accounts")
          .insert([
            {
              user_id: user.id,
              name: newAccount.name,
              account_size: sizeGate.value,
              account_number: newAccount.id,
              category: newAccount.category,
              mode: newAccount.mode,
              is_active: true,
              can_add_trades: true,
              consistency: newAccount.rules?.consistency ?? null,
              max_drawdown: newAccount.rules?.maxDrawdown ?? null,
              daily_drawdown: newAccount.rules?.dailyDrawdown ?? null,
              profit_target: newAccount.rules?.profitTarget ?? null,
              winning_days: newAccount.rules?.winningDays ?? null,
              winning_day_threshold: newAccount.rules?.winningDayThreshold ?? null,
            },
          ])
          .select()
          .single()

        if (error) {
          console.error(error)
          showPopup(
            persistentError("Account Creation Failed", "Failed to create account.")
          )
          return
        }

        if (!data) return

        const purchaseExpense = await syncPropFirmAccountPurchaseExpense(
          supabase,
          user.id,
          String(data.id),
          {
            name: newAccount.name,
            category: newAccount.category,
            mode: newAccount.mode,
            purchaseCost: newAccount.purchaseCost,
            datePaid: newAccount.purchaseDate,
          }
        )
        if (!purchaseExpense.ok) {
          showPopup(
            persistentError(
              "Purchase Cost Not Saved",
              "Account saved, but the purchase cost was not recorded. Edit the account and save again."
            )
          )
        }

        const row: TradeAccountOption = {
          name: data.name,
          size: data.account_size ?? "",
          id: String(data.id),
          account_number: data.account_number ?? null,
          mode: data.mode,
          category: data.category,
        }

        setAccounts((prev) => {
          const next = [...prev, row]
          setCanCreateMoreAccounts(
            clientHasProAccess ||
              countTradeEntryEnabledAccounts(next) < FREE_PLAN_ACCOUNT_LIMIT
          )
          return next
        })
        setSelectedAccount(row)
        setShowCreateModal(false)
      } finally {
        creatingAccountRef.current = false
      }
    },
    [access, clientHasProAccess, profile, showPopup, user?.id]
  )

  return (
    <>
      <FeedbackModal {...feedbackModalProps} />
      <div
        data-tt-import-v2
        data-tt-presentation-root=""
        data-tt-presentation-migrated=""
        className={`tt-import-v2-page max-lg:px-3 ${AUTH_PAGE_CONTAINER_CLASS}`}
      >
        <div className="tt-import-v2-stack">
          <header className="tt-import-v2-toolbar">
            <h1 className="tt-import-v2-title lg:sr-only">Import Trades</h1>
            <p className="tt-import-v2-subtitle">
              Bring historical trades into your journal from a CSV export, or
              connect a broker for automated imports. Pick a destination account
              before you upload.
            </p>
          </header>

          {!user ? (
            <p className="tt-import-v2-card text-sm text-[var(--tt-text-secondary)]">
              Please log in to import trades.
            </p>
          ) : (
            <div className="tt-import-v2-layout">
              <ImportWorkflowColumn
                importMethod={importMethod}
                setImportMethod={setImportMethod}
                platform={platform}
                setPlatform={setPlatform}
                accounts={accounts}
                selectedAccount={selectedAccount}
                onSelectAccount={setSelectedAccount}
                onOpenCreate={() => setShowCreateModal(true)}
                canCreateMoreAccounts={canCreateMoreAccounts}
                csvAccount={csvAccount}
                onSingleTrade={(patch) => {
                  setQuickTradeInitialPatch(patch)
                  setShowQuickTrade(true)
                }}
              />

              <aside className="tt-import-v2-card">
                <p className="tt-import-v2-section-label">
                  {importMethod === "csv"
                    ? `${platform} export guide`
                    : "Broker connection"}
                </p>
                {importMethod === "csv" ? (
                  <>
                    <ol className="tt-import-v2-guidance-list">
                      {guidance.exportSteps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                    <ul className="tt-import-v2-guidance-list mt-3 list-disc">
                      {guidance.formatNotes.map((note) => (
                        <li key={note}>{note}</li>
                      ))}
                    </ul>
                    <p className="tt-import-v2-hint">
                      Accepted file type: <strong>.csv</strong>. Parsing uses
                      existing TradeTraxs column matching — preview before
                      import when diagnostics appear.
                    </p>
                    <p className="tt-import-v2-hint">
                      <Link href="/csv-support" className="tt-import-v2-link">
                        Submit an unsupported format
                      </Link>
                    </p>
                  </>
                ) : (
                  <div className="tt-import-v2-broker-cta">
                    Tradovate and Rithmic sync run from Broker Integrations —
                    not from a CSV upload. Connect your account, then import
                    fills from the integration flow.
                    <p className="mt-3">
                      <Link
                        href="/settings#broker-integrations"
                        className="tt-import-v2-link"
                      >
                        Open Broker Integrations
                      </Link>
                    </p>
                  </div>
                )}
              </aside>
            </div>
          )}
        </div>
      </div>

      <CreateAccountModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSave={handleCreateAccount}
      />

      <QuickTradeModal
        open={showQuickTrade}
        userId={user?.id ?? null}
        initialCsvPatch={quickTradeInitialPatch}
        onClose={() => {
          setShowQuickTrade(false)
          setQuickTradeInitialPatch(null)
        }}
      />
    </>
  )
}

function ImportWorkflowColumn({
  importMethod,
  setImportMethod,
  platform,
  setPlatform,
  accounts,
  selectedAccount,
  onSelectAccount,
  onOpenCreate,
  canCreateMoreAccounts,
  csvAccount,
  onSingleTrade,
}: {
  importMethod: CsvImportMethod
  setImportMethod: (m: CsvImportMethod) => void
  platform: CsvSupportBroker
  setPlatform: (p: CsvSupportBroker) => void
  accounts: TradeAccountOption[]
  selectedAccount: TradeAccountOption | null
  onSelectAccount: (a: TradeAccountOption | null) => void
  onOpenCreate: () => void
  canCreateMoreAccounts: boolean
  csvAccount: {
    id: string
    name: string
    size: string
    account_number: string | null
    mode: string
    category: string | null
  } | null
  onSingleTrade: (patch: QuickTradeCsvFormPatch) => void
}) {
  return (
    <div className="tt-import-v2-card space-y-5">
      <section>
        <p className="tt-import-v2-section-label">Import method</p>
        <div className="tt-import-v2-method-row">
          <button
            type="button"
            className="tt-import-v2-chip"
            data-active={importMethod === "csv" ? "true" : "false"}
            onClick={() => setImportMethod("csv")}
          >
            CSV file
          </button>
          <button
            type="button"
            className="tt-import-v2-chip"
            data-active={importMethod === "broker" ? "true" : "false"}
            onClick={() => setImportMethod("broker")}
          >
            Broker connection
          </button>
        </div>
      </section>

      {importMethod === "csv" ? (
        <>
          <section>
            <p className="tt-import-v2-section-label">Platform</p>
            <div className="tt-import-v2-platform-grid">
              {CSV_SUPPORT_BROKERS.map((name) => (
                <button
                  key={name}
                  type="button"
                  className="tt-import-v2-platform"
                  data-active={platform === name ? "true" : "false"}
                  onClick={() => setPlatform(name)}
                >
                  {name}
                </button>
              ))}
            </div>
            <p className="tt-import-v2-hint">
              Platform choice updates guidance only — we still auto-detect format
              from your file headers.
            </p>
          </section>

          <section>
            <p className="tt-import-v2-section-label">Destination account</p>
            <TradeAccountPicker
              accounts={accounts}
              selectedAccount={selectedAccount}
              onSelect={onSelectAccount}
              onOpenCreate={onOpenCreate}
              disableCreate={!canCreateMoreAccounts}
            />
            {!selectedAccount ? (
              <p className="tt-import-v2-account-warning">
                Select or create an account before importing.
              </p>
            ) : null}
          </section>

          <section className="tt-csv-import-panel border-t border-[var(--tt-border)] pt-4">
            <p className="tt-import-v2-section-label">Upload CSV</p>
            <CsvImportPanel
              enableDragDrop
              suppressInlineFormatHelp
              hideRawJsonPreview
              fileInputId={CSV_INPUT_ID}
              selectedAccount={csvAccount}
              requireSelectedAccount
              importSource="import_page_v2"
              importButtonClassName="tt-import-v2-import-btn"
              onSingleTradeDetected={onSingleTrade}
            />
          </section>
        </>
      ) : (
        <p className="text-sm text-[var(--tt-text-secondary)]">
          Use Broker Integrations for Tradovate or Rithmic automatic imports.
          See the panel on the right.
        </p>
      )}
    </div>
  )
}