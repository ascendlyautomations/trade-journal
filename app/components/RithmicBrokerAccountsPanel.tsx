"use client"

import CreateAccountModal, {
  type Props as CreateAccountModalProps,
} from "@/components/CreateAccountModal"
import ActionButton from "@/app/components/ui/ActionButton"
import { buildRithmicCreateAccountInitialValues } from "@/lib/integrations/rithmic/rithmicBrokerAccountFormDefaults"
import { supabaseBearerHeaders } from "@/lib/supabaseBearerFetch"
import { ensureAccountsLoaded } from "@/lib/appDataCache"
import { invalidateTradingAccountsSettingsCache } from "@/lib/tradingAccountsSettingsCache"
import { loadBrokerLinkEligibleAccounts } from "@/lib/integrations/brokerLinkEligibleAccounts"
import { createBrokerImportRequestGuard } from "@/lib/integrations/brokerImportRequestGuard"
import { reconcileBrokerImportMutation } from "@/lib/integrations/brokerImportReconciliation"
import {
  loadBrokerConnectionsCached,
  writeBrokerConnectionAccountsCache,
  readBrokerConnectionAccountsCache,
  invalidateBrokerConnectionAccountsCache,
} from "@/lib/integrations/brokerIntegrationsSessionCache"
import BrokerLinkExistingModal from "@/app/components/settings/broker/BrokerLinkExistingModal"
import { supabase } from "@/lib/supabaseClient"
import { formatRithmicConnectionStatusLabel } from "@/lib/integrations/rithmic/rithmicConnectionStatusLabel"
import { toUserFacingErrorMessage } from "@/lib/userFacingError"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  SETTINGS_V2_BTN_PRIMARY,
  SETTINGS_V2_BTN_SECONDARY,
  SETTINGS_V2_EMPTY,
  SETTINGS_V2_ERROR,
  SETTINGS_V2_GROUP_DESC,
  SETTINGS_V2_INPUT,
  SETTINGS_V2_LABEL,
  SETTINGS_V2_STATUS_POSITIVE,
} from "@/app/components/settings/settingsV2Chrome"

type RithmicConnection = {
  id: string
  label: string
  connected: boolean
  status: string
  api_environment: string | null
}

type BrokerAccount = {
  id: string
  externalAccountId: string
  externalAccountName: string | null
  externalDisplayName?: string | null
  metadata?: Record<string, unknown>
  tradetraxsAccountId: string | null
  tradetraxsAccountName: string | null
  status: string
  lastSyncSuccessAt?: string | null
  lastSyncStatus?: string
}

type CreateAccountSavePayload = Parameters<CreateAccountModalProps["onSave"]>[0]

function formatLastSynced(iso: string | null | undefined): string {
  if (!iso) return "Never imported"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "Never imported"
  return `Last imported ${d.toLocaleString()}`
}

export default function RithmicBrokerAccountsPanel({
  userId,
  embedded = false,
  settingsV2 = false,
  connectionsRevision = 0,
}: {
  userId: string | undefined
  embedded?: boolean
  settingsV2?: boolean
  /** Bumps when connections change (connect / disconnect / reconnect). */
  connectionsRevision?: number
}) {
  const [connections, setConnections] = useState<RithmicConnection[]>([])
  const [accountsByConnection, setAccountsByConnection] = useState<
    Record<string, { state: string; accounts: BrokerAccount[] }>
  >({})
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [syncingMappingId, setSyncingMappingId] = useState<string | null>(null)
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null)
  const [importPasswordPrompt, setImportPasswordPrompt] = useState<{
    connectionId: string
    account: BrokerAccount
  } | null>(null)
  const [importPassword, setImportPassword] = useState("")
  const [linkTarget, setLinkTarget] = useState<{
    connectionId: string
    account: BrokerAccount
  } | null>(null)
  const [linkMode, setLinkMode] = useState<"create" | "link">("create")
  const [ownedAccounts, setOwnedAccounts] = useState<{ id: string; name: string }[]>([])
  const [selectedAccountId, setSelectedAccountId] = useState("")
  const [creatingAndLinking, setCreatingAndLinking] = useState(false)
  const [linkAccountsLoading, setLinkAccountsLoading] = useState(false)
  const [linkAccountsError, setLinkAccountsError] = useState<string | null>(null)
  const importGuardRef = useRef(createBrokerImportRequestGuard())

  const loadConnectionAccounts = useCallback(async (connectionId: string) => {
    if (userId) {
      const cached = readBrokerConnectionAccountsCache<{
        state: string
        accounts: BrokerAccount[]
      }>(userId, connectionId)
      if (cached) {
        setAccountsByConnection((prev) => ({ ...prev, [connectionId]: cached }))
        return
      }
    }
    try {
      const headers = await supabaseBearerHeaders()
      const res = await fetch(
        `/api/integrations/rithmic/connections/${connectionId}/accounts`,
        { headers }
      )
      if (!res.ok) throw new Error("Could not load Rithmic accounts.")
      const body = (await res.json()) as { state: string; accounts: BrokerAccount[] }
      if (userId) {
        writeBrokerConnectionAccountsCache(userId, connectionId, body)
      }
      setAccountsByConnection((prev) => ({ ...prev, [connectionId]: body }))
    } catch {
      setAccountsByConnection((prev) => ({
        ...prev,
        [connectionId]: { state: "error", accounts: [] },
      }))
    }
  }, [userId])

  const loadConnections = useCallback(async () => {
    if (!userId) {
      setConnections([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const body = await loadBrokerConnectionsCached({
        userId,
        provider: "rithmic",
        fetch: async () => {
          const headers = await supabaseBearerHeaders()
          const res = await fetch("/api/integrations/rithmic/connections", {
            headers,
          })
          if (res.status === 401) {
            return { connections: [] as RithmicConnection[] }
          }
          if (!res.ok) throw new Error("Could not load Rithmic connections.")
          return (await res.json()) as { connections: RithmicConnection[] }
        },
      })
      const list = body.connections ?? []
      setConnections(list)
      await Promise.all(list.map((c) => loadConnectionAccounts(c.id)))
    } catch (err) {
      setError(toUserFacingErrorMessage(err, "Could not load Rithmic connections."))
    } finally {
      setLoading(false)
    }
  }, [userId, loadConnectionAccounts])

  useEffect(() => {
    void loadConnections()
  }, [loadConnections, connectionsRevision])

  const brokerCreateInitial = useMemo(() => {
    if (!linkTarget) return null
    const view = {
      id: linkTarget.account.id,
      provider: "rithmic" as const,
      externalAccountId: linkTarget.account.externalAccountId,
      externalAccountName: linkTarget.account.externalAccountName,
      externalDisplayName: linkTarget.account.externalDisplayName ?? null,
      metadata: linkTarget.account.metadata ?? {},
      tradetraxsAccountId: linkTarget.account.tradetraxsAccountId,
      tradetraxsAccountName: linkTarget.account.tradetraxsAccountName,
      syncEnabled: true,
      status: "discovered" as const,
      discoveredAt: "",
      lastSeenAt: "",
    }
    return buildRithmicCreateAccountInitialValues(view)
  }, [linkTarget])

  const brokerDisplayName =
    linkTarget?.account.externalAccountName?.trim() ||
    linkTarget?.account.externalAccountId ||
    "Rithmic account"

  async function openLinkModal(connectionId: string, account: BrokerAccount) {
    setLinkTarget({ connectionId, account })
    setLinkMode(account.tradetraxsAccountId ? "link" : "create")
    setSelectedAccountId(account.tradetraxsAccountId ?? "")
    setLinkAccountsError(null)
    if (!userId) {
      setOwnedAccounts([])
      return
    }
    setLinkAccountsLoading(true)
    const { accounts, error: loadErr } = await loadBrokerLinkEligibleAccounts(
      supabase,
      userId
    )
    setOwnedAccounts(accounts)
    if (loadErr) {
      setLinkAccountsError(
        toUserFacingErrorMessage(
          new Error(loadErr),
          "Could not load eligible trading accounts."
        )
      )
    }
    setLinkAccountsLoading(false)
  }

  async function submitCreateAndLink(acc: CreateAccountSavePayload) {
    if (!linkTarget || !userId) return
    setCreatingAndLinking(true)
    setError(null)
    try {
      const headers = {
        ...(await supabaseBearerHeaders()),
        "Content-Type": "application/json",
      }
      const res = await fetch(
        `/api/integrations/rithmic/connections/${linkTarget.connectionId}/accounts/link`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            brokerIntegrationAccountId: linkTarget.account.id,
            action: "create",
            createAccount: {
              name: acc.name,
              size: acc.size,
              accountNumber: acc.id,
              category: acc.category,
              mode: acc.mode,
              rules: acc.rules,
              purchaseCost: acc.purchaseCost,
              purchaseDate: acc.purchaseDate,
            },
          }),
        }
      )
      const data = (await res.json()) as { error?: string; accounts?: BrokerAccount[] }
      if (!res.ok) throw new Error(data.error ?? "Could not link account.")
      if (data.accounts) {
        setAccountsByConnection((prev) => ({
          ...prev,
          [linkTarget.connectionId]: {
            state: prev[linkTarget.connectionId]?.state ?? "connected",
            accounts: data.accounts!,
          },
        }))
      }
      invalidateTradingAccountsSettingsCache(userId)
      await ensureAccountsLoaded(supabase, userId, { force: true })
      setLinkTarget(null)
    } catch (err) {
      setError(toUserFacingErrorMessage(err, "Could not create and link account."))
    } finally {
      setCreatingAndLinking(false)
    }
  }

  async function submitLinkExisting() {
    if (!linkTarget || !userId || !selectedAccountId) return
    setBusy(true)
    setError(null)
    try {
      const headers = {
        ...(await supabaseBearerHeaders()),
        "Content-Type": "application/json",
      }
      const res = await fetch(
        `/api/integrations/rithmic/connections/${linkTarget.connectionId}/accounts/link`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            brokerIntegrationAccountId: linkTarget.account.id,
            action: "link",
            tradetraxsAccountId: selectedAccountId,
          }),
        }
      )
      const data = (await res.json()) as { error?: string; accounts?: BrokerAccount[] }
      if (!res.ok) throw new Error(data.error ?? "Could not link account.")
      if (data.accounts) {
        setAccountsByConnection((prev) => ({
          ...prev,
          [linkTarget.connectionId]: {
            state: prev[linkTarget.connectionId]?.state ?? "connected",
            accounts: data.accounts!,
          },
        }))
      }
      setLinkTarget(null)
    } catch (err) {
      setError(toUserFacingErrorMessage(err, "Could not link account."))
    } finally {
      setBusy(false)
    }
  }

  async function handleSyncTrades(
    connectionId: string,
    account: BrokerAccount,
    transientPassword?: string | null
  ) {
    if (!account.tradetraxsAccountId || !userId) return
    if (syncingMappingId === account.id) return
    const importGen = importGuardRef.current.beginImport(account.id)
    setSyncingMappingId(account.id)
    setSyncFeedback(null)
    setError(null)
    try {
      const headers = {
        ...(await supabaseBearerHeaders()),
        "Content-Type": "application/json",
      }
      const res = await fetch(
        `/api/integrations/rithmic/connections/${connectionId}/accounts/${account.id}/sync`,
        {
          method: "POST",
          headers,
          body: JSON.stringify(
            transientPassword
              ? { password: transientPassword }
              : {}
          ),
        }
      )
      const data = (await res.json()) as {
        error?: string
        summary?: {
          tradesCreated: number
          tradesUpdated: number
          duplicateExecutions: number
          newTradeIds?: string[]
          error?: string
          errorCode?: string
        }
        accounts?: BrokerAccount[]
      }
      if (
        !res.ok &&
        data.summary?.errorCode === "rithmic_password_required"
      ) {
        setImportPasswordPrompt({ connectionId, account })
        setImportPassword("")
        setError(
          data.summary.error ??
            "Enter your Rithmic password to import. TradeTraxs does not save it."
        )
        return
      }
      if (!res.ok) {
        throw new Error(data.summary?.error ?? data.error ?? "Could not import trades.")
      }
      if (!importGuardRef.current.isCurrent(account.id, importGen)) return
      setImportPasswordPrompt(null)
      setImportPassword("")
      if (data.accounts) {
        setAccountsByConnection((prev) => ({
          ...prev,
          [connectionId]: {
            state: prev[connectionId]?.state ?? "connected",
            accounts: data.accounts!,
          },
        }))
      }
      const s = data.summary
      const newIds = s?.newTradeIds ?? []
      if (s) {
        const imported = s.tradesCreated
        setSyncFeedback(
          imported > 0
            ? `${imported} new trade${imported === 1 ? "" : "s"} imported.`
            : "You're all caught up — no new Rithmic trades."
        )
      }
      const created = s?.tradesCreated ?? 0
      const updated = s?.tradesUpdated ?? 0
      if (created > 0 || updated > 0) {
        await reconcileBrokerImportMutation({
          userId,
          client: supabase,
          connectionId,
          newTradeIds: newIds,
        })
      } else {
        invalidateBrokerConnectionAccountsCache(userId, connectionId)
      }
    } catch (err) {
      setError(toUserFacingErrorMessage(err, "Could not import Rithmic trades."))
    } finally {
      setSyncingMappingId(null)
    }
  }

  if (!userId) return null
  if (loading && connections.length === 0) {
    if (embedded) return null
    return <p className="text-sm text-white/60">Loading Rithmic accounts…</p>
  }
  if (connections.length === 0) {
    return null
  }

  const wrapperClass = settingsV2
    ? "space-y-4 border-t border-[color:var(--tt-border)] pt-4"
    : embedded
      ? "space-y-4 border-t border-white/10 pt-6"
      : "mt-6 space-y-4 border-t border-white/10 pt-6"

  const refreshBtnClass = settingsV2
    ? `${SETTINGS_V2_BTN_SECONDARY} mt-3 px-2.5 py-1.5 text-xs`
    : `tt-broker-btn-neutral mt-3 rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-xs text-white`
  const importBtnClass = settingsV2
    ? `${SETTINGS_V2_BTN_PRIMARY} px-2.5 py-1.5 text-xs`
    : "tt-broker-btn-import rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200"
  const manageBtnClass = settingsV2
    ? `${SETTINGS_V2_BTN_SECONDARY} px-2.5 py-1.5 text-xs`
    : "tt-broker-btn-manage rounded-lg border border-blue-400/40 bg-blue-500/10 px-3 py-2 text-xs text-blue-200"
  const linkedBlockClass = settingsV2
    ? "tt-settings-v2-broker-login-card"
    : "tt-broker-linked-block rounded-xl border border-white/10 bg-black/20 p-4"
  const accountRowClass = settingsV2
    ? "tt-settings-v2-broker-account-row"
    : "tt-broker-account-row flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/30 px-3 py-2.5"
  const fieldInputClass = settingsV2
    ? `${SETTINGS_V2_INPUT} mt-1 w-full text-sm`
    : "mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
  const fieldLabelClass = settingsV2 ? SETTINGS_V2_LABEL : "text-xs text-gray-400"
  const cancelBtnClass = settingsV2
    ? `${SETTINGS_V2_BTN_SECONDARY} px-3 py-2 text-sm`
    : "rounded-lg px-3 py-2 text-sm text-gray-400"
  const importSubmitClass = settingsV2
    ? `${SETTINGS_V2_BTN_PRIMARY} w-auto px-4 py-2 text-sm`
    : "tt-broker-btn-primary rounded-lg bg-blue-600 px-4 py-2 text-sm text-white"
  const passwordPanelClass = settingsV2
    ? "tt-settings-v2-broker-login-card border border-[color:color-mix(in_srgb,var(--tt-negative)_30%,var(--tt-border))]"
    : "tt-broker-form-panel rounded-xl border border-amber-400/30 bg-amber-950/20 p-4"

  return (
    <div className={wrapperClass}>
      {embedded ? (
        <h3
          className={
            settingsV2 ? "tt-settings-v2-list-row-title text-sm" : "text-sm font-semibold text-white"
          }
        >
          Linked accounts &amp; import
        </h3>
      ) : (
        <div>
          <h3 className="text-base font-semibold text-white">Linked accounts &amp; import</h3>
          <p className="mt-1 text-sm text-white/60">
            Link Rithmic accounts to TradeTraxs, then import new trades when you need them.
          </p>
        </div>
      )}

      {settingsV2 ? (
        <p className={SETTINGS_V2_GROUP_DESC}>
          Link Rithmic accounts to TradeTraxs, then import new trades when you need them.
        </p>
      ) : null}

      {error ? (
        <p className={settingsV2 ? SETTINGS_V2_ERROR : "text-sm text-red-300"}>{error}</p>
      ) : null}
      {syncFeedback ? (
        <p className={settingsV2 ? SETTINGS_V2_STATUS_POSITIVE : "text-sm text-emerald-200/90"}>
          {syncFeedback}
        </p>
      ) : null}

      {importPasswordPrompt ? (
        <div className={passwordPanelClass}>
          <h4
            className={
              settingsV2 ? "tt-settings-v2-list-row-title" : "text-sm font-medium text-white"
            }
          >
            Enter Rithmic password to import
          </h4>
          <p className={settingsV2 ? `${SETTINGS_V2_GROUP_DESC} mt-1` : "mt-1 text-xs text-white/60"}>
            Password is sent once over HTTPS for this import and is not stored.
          </p>
          <label className="mt-3 block">
            <span className={fieldLabelClass}>Rithmic password</span>
            <input
              type="password"
              autoComplete="current-password"
              className={fieldInputClass}
              value={importPassword}
              onChange={(e) => setImportPassword(e.target.value)}
            />
          </label>
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              className={cancelBtnClass}
              onClick={() => {
                setImportPasswordPrompt(null)
                setImportPassword("")
              }}
            >
              Cancel
            </button>
            <ActionButton
              type="button"
              className={importSubmitClass}
              disabled={
                !importPassword ||
                syncingMappingId === importPasswordPrompt.account.id
              }
              onClick={() =>
                void handleSyncTrades(
                  importPasswordPrompt.connectionId,
                  importPasswordPrompt.account,
                  importPassword
                )
              }
            >
              {syncingMappingId === importPasswordPrompt.account.id
                ? "Importing…"
                : "Import"}
            </ActionButton>
          </div>
        </div>
      ) : null}

      {connections.map((connection) => {
        const payload = accountsByConnection[connection.id]
        const brokerAccounts = payload?.accounts ?? []

        return (
          <div
            key={connection.id}
            className={linkedBlockClass}
          >
            {!embedded ? (
              <>
                <p className="font-medium text-white">{connection.label}</p>
                <p className="mt-1 text-xs text-gray-400">
                  {formatRithmicConnectionStatusLabel(connection.status)}
                </p>
              </>
            ) : null}
            <ActionButton
              type="button"
              className={refreshBtnClass}
              disabled={busy}
              onClick={() => {
                void loadConnectionAccounts(connection.id)
              }}
            >
              Refresh accounts
            </ActionButton>

            {!payload ? (
              <p className={settingsV2 ? SETTINGS_V2_EMPTY : "mt-3 text-sm text-gray-400"}>
                Loading accounts…
              </p>
            ) : brokerAccounts.length === 0 ? (
              <p className={settingsV2 ? SETTINGS_V2_EMPTY : "mt-3 text-sm text-gray-400"}>
                {connection.status === "reconnect_required"
                  ? "Reconnect Rithmic to refresh broker accounts, or use Refresh accounts after reconnecting."
                  : "No broker accounts found yet. Connect Rithmic, then refresh."}
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {brokerAccounts.map((row) => {
                  const label =
                    row.externalAccountName?.trim() || row.externalAccountId.split("|").pop()
                  const linked = Boolean(row.tradetraxsAccountId)
                  return (
                    <li
                      key={row.id}
                      className={accountRowClass}
                    >
                      <div className="min-w-0 flex-1">
                        <p
                          className={
                            settingsV2 ? "tt-settings-v2-list-row-title" : "text-sm text-white"
                          }
                        >
                          {label}
                        </p>
                        {linked ? (
                          <>
                            <p
                              className={
                                settingsV2
                                  ? "tt-settings-v2-list-row-sub"
                                  : "text-xs text-emerald-300"
                              }
                            >
                              Rithmic → {row.tradetraxsAccountName ?? "Trading account"}
                            </p>
                            <p
                              className={
                                settingsV2 ? "tt-settings-v2-list-row-sub" : "text-xs text-gray-500"
                              }
                            >
                              {formatLastSynced(row.lastSyncSuccessAt)}
                            </p>
                          </>
                        ) : (
                          <p
                            className={
                              settingsV2 ? "tt-settings-v2-list-row-sub" : "text-xs text-gray-400"
                            }
                          >
                            Not linked
                          </p>
                        )}
                      </div>
                      <div
                        className={
                          settingsV2
                            ? "tt-settings-v2-broker-account-row__actions"
                            : "flex flex-wrap gap-2"
                        }
                      >
                        {linked ? (
                          <ActionButton
                            type="button"
                            className={importBtnClass}
                            disabled={busy || syncingMappingId === row.id}
                            onClick={() => void handleSyncTrades(connection.id, row)}
                          >
                            {syncingMappingId === row.id ? "Importing…" : "Import New Trades"}
                          </ActionButton>
                        ) : null}
                        <ActionButton
                          type="button"
                          className={manageBtnClass}
                          disabled={busy}
                          onClick={() => void openLinkModal(connection.id, row)}
                        >
                          {linked ? "Manage" : "Link Account"}
                        </ActionButton>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )
      })}

      {linkTarget && linkMode === "create" && brokerCreateInitial ? (
        <CreateAccountModal
          open
          dialogTitle="Create & link trading account"
          dialogSubtitle="Rithmic provides account name and ID; choose prop firm, size, and other journal fields."
          saveLabel="Create & link"
          overlayClassName="z-[100]"
          initialAccount={brokerCreateInitial}
          brokerContext={{
            brokerName: "Rithmic",
            brokerAccountName: brokerDisplayName,
            brokerAccountId: linkTarget.account.externalAccountId,
          }}
          supplementaryFooterLink={{
            label: "Link an existing TradeTraxs account instead",
            onClick: () => setLinkMode("link"),
            disabled: creatingAndLinking,
          }}
          onClose={() => setLinkTarget(null)}
          onSave={async (acc) => {
            await submitCreateAndLink(acc)
          }}
        />
      ) : null}

      {linkTarget && linkMode === "link" ? (
        <BrokerLinkExistingModal
          brokerLabel="Rithmic"
          brokerAccountLabel={brokerDisplayName}
          accounts={ownedAccounts}
          loading={linkAccountsLoading}
          loadError={linkAccountsError}
          selectedAccountId={selectedAccountId}
          onSelectAccountId={setSelectedAccountId}
          busy={busy}
          onSwitchToCreate={() => setLinkMode("create")}
          onClose={() => setLinkTarget(null)}
          onConfirm={() => void submitLinkExisting()}
        />
      ) : null}
    </div>
  )
}
