"use client"

import CreateAccountModal, {
  type Props as CreateAccountModalProps,
} from "@/components/CreateAccountModal"
import ActionButton from "@/app/components/ui/ActionButton"
import { buildTradovateCreateAccountInitialValues } from "@/lib/integrations/tradovate/tradovateBrokerAccountFormDefaults"
import { startTradovateOAuthConnect } from "@/lib/startTradovateOAuthConnect"
import { supabase } from "@/lib/supabaseClient"
import { supabaseBearerHeaders } from "@/lib/supabaseBearerFetch"
import { ensureAccountsLoaded } from "@/lib/appDataCache"
import { invalidateTradingAccountsSettingsCache } from "@/lib/tradingAccountsSettingsCache"
import { toUserFacingErrorMessage } from "@/lib/userFacingError"
import type { TradovateListenerSnapshot } from "@/lib/integrations/tradovate/tradovateListenerStatus"
import { loadBrokerLinkEligibleAccounts } from "@/lib/integrations/brokerLinkEligibleAccounts"
import { useCallback, useEffect, useRef, useState } from "react"
import { createBrokerImportRequestGuard } from "@/lib/integrations/brokerImportRequestGuard"
import { reconcileBrokerImportMutation } from "@/lib/integrations/brokerImportReconciliation"
import {
  loadBrokerConnectionsCached,
  readBrokerConnectionAccountsCache,
  writeBrokerConnectionAccountsCache,
  invalidateBrokerConnectionAccountsCache,
} from "@/lib/integrations/brokerIntegrationsSessionCache"
import BrokerLinkExistingModal from "@/app/components/settings/broker/BrokerLinkExistingModal"
import { maskBrokerIdentifier } from "@/lib/integrations/rithmic/rithmicSyncLogger"
import {
  SETTINGS_V2_BTN_DESTRUCTIVE,
  SETTINGS_V2_BTN_PRIMARY,
  SETTINGS_V2_BTN_SECONDARY,
  SETTINGS_V2_EMPTY,
  SETTINGS_V2_ERROR,
  SETTINGS_V2_HELP,
  SETTINGS_V2_STATUS_POSITIVE,
} from "@/app/components/settings/settingsV2Chrome"

type TradovateConnection = {
  id: string
  label: string
  connected: boolean
  status: string
  provider_display_name: string | null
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
  autoSyncEnabled?: boolean
  lastBrokerEventAt?: string | null
}

type CreateAccountSavePayload = Parameters<CreateAccountModalProps["onSave"]>[0]

type ConnectionAccountsPayload = {
  state: string
  accounts: BrokerAccount[]
  listener?: TradovateListenerSnapshot | null
}

export default function TradovateIntegrationSettingsSection({
  userId,
  presentation = "legacy",
}: {
  userId: string | undefined
  presentation?: "settings-v2" | "legacy"
}) {
  const useV2 = presentation === "settings-v2"
  const [connections, setConnections] = useState<TradovateConnection[]>([])
  const [accountsByConnection, setAccountsByConnection] = useState<
    Record<string, ConnectionAccountsPayload>
  >({})
  const [loading, setLoading] = useState(true)
  const [refreshingId, setRefreshingId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [linkTarget, setLinkTarget] = useState<{
    connectionId: string
    account: BrokerAccount
  } | null>(null)
  const [ownedAccounts, setOwnedAccounts] = useState<{ id: string; name: string }[]>([])
  const [linkMode, setLinkMode] = useState<"create" | "link">("create")
  const [selectedAccountId, setSelectedAccountId] = useState("")
  const [creatingAndLinking, setCreatingAndLinking] = useState(false)
  const [syncingMappingId, setSyncingMappingId] = useState<string | null>(null)
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null)
  const [expandedConnections, setExpandedConnections] = useState<Record<string, boolean>>(
    {}
  )
  const [disconnectTargetId, setDisconnectTargetId] = useState<string | null>(null)
  const [linkAccountsLoading, setLinkAccountsLoading] = useState(false)
  const [linkAccountsError, setLinkAccountsError] = useState<string | null>(null)
  const importGuardRef = useRef(createBrokerImportRequestGuard())

  const loadConnectionAccounts = useCallback(
    async (connectionId: string, refresh?: boolean) => {
      if (userId && !refresh) {
        const cached = readBrokerConnectionAccountsCache<ConnectionAccountsPayload>(
          userId,
          connectionId
        )
        if (cached) {
          setAccountsByConnection((prev) => ({ ...prev, [connectionId]: cached }))
          return
        }
      }
      const headers = await supabaseBearerHeaders()
      const qs = refresh ? "?refresh=1" : ""
      const res = await fetch(
        `/api/integrations/tradovate/connections/${connectionId}/accounts${qs}`,
        { headers }
      )
      if (!res.ok) {
        throw new Error("Could not load broker accounts for this connection.")
      }
      const body = (await res.json()) as ConnectionAccountsPayload
      if (userId) {
        writeBrokerConnectionAccountsCache(userId, connectionId, body)
      }
      setAccountsByConnection((prev) => ({ ...prev, [connectionId]: body }))
    },
    [userId]
  )

  const loadConnections = useCallback(async (opts?: { force?: boolean }) => {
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
        provider: "tradovate",
        force: opts?.force === true,
        fetch: async () => {
          const headers = await supabaseBearerHeaders()
          const res = await fetch("/api/integrations/tradovate/connections", {
            headers,
          })
          if (res.status === 401) {
            return { connections: [] as TradovateConnection[] }
          }
          if (!res.ok) throw new Error("Could not load Tradovate connections.")
          return (await res.json()) as { connections: TradovateConnection[] }
        },
      })
      const list = body.connections ?? []
      setConnections(list)
      await Promise.all(
        list.filter((c) => c.connected).map((c) => loadConnectionAccounts(c.id))
      )
    } catch (err) {
      setError(toUserFacingErrorMessage(err, "Could not load Tradovate connections."))
    } finally {
      setLoading(false)
    }
  }, [userId, loadConnectionAccounts])

  useEffect(() => {
    void loadConnections()
  }, [loadConnections])

  async function handleConnect(reconnectConnectionId?: string) {
    setBusy(true)
    setError(null)
    try {
      await startTradovateOAuthConnect(
        reconnectConnectionId ? { reconnectConnectionId } : undefined
      )
    } catch (err) {
      setError(toUserFacingErrorMessage(err, "Could not connect Tradovate."))
      setBusy(false)
    }
  }

  async function confirmDisconnect() {
    if (!disconnectTargetId) return
    const connectionId = disconnectTargetId
    setBusy(true)
    setError(null)
    try {
      const headers = {
        ...(await supabaseBearerHeaders()),
        "Content-Type": "application/json",
      }
      const res = await fetch(
        `/api/integrations/tradovate/connections/${connectionId}/disconnect`,
        { method: "POST", headers }
      )
      if (!res.ok) throw new Error("Could not disconnect this Tradovate connection.")
      setDisconnectTargetId(null)
      if (userId) {
        invalidateBrokerConnectionAccountsCache(userId, connectionId)
      }
      await loadConnections({ force: true })
    } catch (err) {
      setError(toUserFacingErrorMessage(err, "Could not disconnect Tradovate."))
    } finally {
      setBusy(false)
    }
  }

  async function handleRefreshAccounts(connectionId: string) {
    setRefreshingId(connectionId)
    setError(null)
    try {
      const headers = await supabaseBearerHeaders()
      const res = await fetch(
        `/api/integrations/tradovate/connections/${connectionId}/accounts/refresh`,
        { method: "POST", headers }
      )
      if (!res.ok) throw new Error("Could not refresh accounts.")
      const body = (await res.json()) as ConnectionAccountsPayload & { connectionId: string }
      const payload = { state: body.state, accounts: body.accounts }
      if (userId) {
        writeBrokerConnectionAccountsCache(userId, connectionId, payload)
      }
      setAccountsByConnection((prev) => ({
        ...prev,
        [connectionId]: payload,
      }))
    } catch (err) {
      setError(toUserFacingErrorMessage(err, "Could not refresh accounts."))
    } finally {
      setRefreshingId(null)
    }
  }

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
    setOwnedAccounts([])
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

  function toggleConnectionExpanded(connectionId: string) {
    setExpandedConnections((prev) => ({
      ...prev,
      [connectionId]: !prev[connectionId],
    }))
  }

  function connectionIsExpanded(connectionId: string): boolean {
    if (useV2) return expandedConnections[connectionId] !== false
    return expandedConnections[connectionId] === true
  }

  async function handleSyncTrades(connectionId: string, account: BrokerAccount) {
    if (!account.tradetraxsAccountId) return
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
        `/api/integrations/tradovate/connections/${connectionId}/accounts/${account.id}/sync`,
        { method: "POST", headers }
      )
      const data = (await res.json()) as {
        error?: string
        code?: string
        summary?: {
          ok?: boolean
          fetched: number
          newExecutions: number
          duplicateExecutions: number
          tradesCreated: number
          tradesUpdated: number
          newTradeIds?: string[]
          status: string
          syncOutcome?: string
          error?: string
          errorCode?: string
        }
        accounts?: BrokerAccount[]
      }
      if (!res.ok) {
        throw new Error(
          data.summary?.error ?? data.error ?? "Could not sync trades."
        )
      }
      if (!importGuardRef.current.isCurrent(account.id, importGen)) return

      if (
        data.code === "BROKER_NO_AVAILABLE_TRADE_HISTORY" ||
        data.summary?.syncOutcome === "no_available_trade_history"
      ) {
        setSyncFeedback(
          "No trades are currently available to import from Tradovate. Import a Tradovate Performance CSV from Add Trade → CSV to add older trades."
        )
        if (userId) {
          await reconcileBrokerImportMutation({
            userId,
            client: supabase,
            connectionId,
          })
        }
        return
      }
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
      if (s) {
        const imported = s.tradesCreated
        const updated = s.tradesUpdated
        const dup = s.duplicateExecutions
        setSyncFeedback(
          imported > 0
            ? `${imported} new trade${imported === 1 ? "" : "s"} found${updated > 0 ? ` (${updated} updated)` : ""}.`
            : updated > 0
              ? `Updated ${updated} trade${updated === 1 ? "" : "s"}.`
              : dup > 0 || imported === 0
                ? "You're all caught up — no new Tradovate trades."
                : "Import complete."
        )
      }
      if (userId && importGuardRef.current.isCurrent(account.id, importGen)) {
        const newIds = s?.newTradeIds ?? []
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
      }
    } catch (err) {
      if (importGuardRef.current.isCurrent(account.id, importGen)) {
        setError(toUserFacingErrorMessage(err, "Could not sync trades."))
      }
    } finally {
      if (importGuardRef.current.isCurrent(account.id, importGen)) {
        setSyncingMappingId(null)
      }
    }
  }

  function formatLastSynced(iso: string | null | undefined): string {
    if (!iso) return "Never synced"
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return "Never synced"
    return `Last synced: ${d.toLocaleString()}`
  }

  async function applyLinkResponse(
    connectionId: string,
    data: { accounts?: BrokerAccount[] }
  ) {
    if (data.accounts) {
      setAccountsByConnection((prev) => ({
        ...prev,
        [connectionId]: {
          state: "connected",
          accounts: data.accounts!,
        },
      }))
    }
    if (userId) {
      invalidateTradingAccountsSettingsCache(userId)
      void ensureAccountsLoaded(supabase, userId, { force: true })
    }
  }

  async function submitLinkExisting() {
    if (!linkTarget || linkMode !== "link") return
    if (!selectedAccountId) {
      setError("Select a TradeTraxs account.")
      return
    }
    setBusy(true)
    setError(null)
    try {
      const headers = {
        ...(await supabaseBearerHeaders()),
        "Content-Type": "application/json",
      }
      const res = await fetch(
        `/api/integrations/tradovate/connections/${linkTarget.connectionId}/accounts/link`,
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
      if (!res.ok) {
        throw new Error(data.error ?? "Could not link account.")
      }
      await applyLinkResponse(linkTarget.connectionId, data)
      setLinkTarget(null)
    } catch (err) {
      setError(toUserFacingErrorMessage(err, "Could not link account."))
    } finally {
      setBusy(false)
    }
  }

  async function submitCreateAndLink(newAccount: CreateAccountSavePayload) {
    if (!linkTarget || creatingAndLinking) return
    setCreatingAndLinking(true)
    setError(null)
    try {
      const headers = {
        ...(await supabaseBearerHeaders()),
        "Content-Type": "application/json",
      }
      const res = await fetch(
        `/api/integrations/tradovate/connections/${linkTarget.connectionId}/accounts/link`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            brokerIntegrationAccountId: linkTarget.account.id,
            action: "create",
            createAccount: {
              name: newAccount.name,
              size: newAccount.size,
              accountNumber: newAccount.id,
              category: newAccount.category,
              mode: newAccount.mode,
              rules: newAccount.rules,
              purchaseCost: newAccount.purchaseCost,
              purchaseDate: newAccount.purchaseDate,
            },
          }),
        }
      )
      const data = (await res.json()) as { error?: string; accounts?: BrokerAccount[] }
      if (!res.ok) {
        throw new Error(data.error ?? "Could not create and link account.")
      }
      await applyLinkResponse(linkTarget.connectionId, data)
      setLinkTarget(null)
    } catch (err) {
      setError(toUserFacingErrorMessage(err, "Could not create and link account."))
      throw err
    } finally {
      setCreatingAndLinking(false)
    }
  }

  const brokerCreateInitial = linkTarget
    ? buildTradovateCreateAccountInitialValues({
        externalAccountId: linkTarget.account.externalAccountId,
        externalAccountName: linkTarget.account.externalAccountName,
        metadata: linkTarget.account.metadata,
      })
    : null

  const brokerDisplayName =
    linkTarget?.account.externalAccountName ??
    linkTarget?.account.externalDisplayName ??
    linkTarget?.account.externalAccountId ??
    ""

  const connectionCount = connections.length
  const hasConnections = connectionCount > 0
  const connectLabel = hasConnections
    ? "Connect Another Login"
    : "Connect Tradovate"
  const connectButtonClass = useV2
    ? `${SETTINGS_V2_BTN_SECONDARY} px-3 py-2 text-sm`
    : "rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500"

  const Root = useV2 ? "div" : "section"
  const rootClass = useV2
    ? "tt-settings-v2-broker-provider"
    : "rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-sm"

  return (
    <Root className={rootClass}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        {!useV2 ? (
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wide text-blue-300">
              Broker integrations
            </h3>
            <p className="mt-1 text-sm font-medium text-white">Tradovate</p>
          </div>
        ) : (
          <p className={SETTINGS_V2_HELP}>
            {hasConnections
              ? `${connectionCount} connected login${connectionCount === 1 ? "" : "s"}`
              : "No Tradovate logins connected"}
          </p>
        )}
        {!loading ? (
          <ActionButton
            type="button"
            className={connectButtonClass}
            disabled={busy || !userId}
            onClick={() => void handleConnect()}
          >
            {connectLabel}
          </ActionButton>
        ) : null}
      </div>

      {loading ? (
        <p className={useV2 ? SETTINGS_V2_EMPTY : "mt-4 text-sm text-gray-400"}>
          Loading connections…
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          {connections.map((connection) => {
            const payload = accountsByConnection[connection.id]
            const brokerAccounts = payload?.accounts ?? []
            const accountsState = payload?.state
            const isConnected = connection.connected
            const expanded = useV2 ? connectionIsExpanded(connection.id) : true
            const accountRowClass = useV2
              ? "tt-settings-v2-broker-account-row"
              : "flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/30 px-3 py-2"
            const refreshClass = useV2
              ? `${SETTINGS_V2_BTN_SECONDARY} px-2.5 py-1.5 text-xs`
              : "rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-xs text-white"
            const importClass = useV2
              ? `${SETTINGS_V2_BTN_PRIMARY} px-2.5 py-1.5 text-xs`
              : "rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-200"
            const manageClass = useV2
              ? `${SETTINGS_V2_BTN_SECONDARY} px-2.5 py-1.5 text-xs`
              : "rounded-lg border border-blue-400/40 bg-blue-500/10 px-3 py-1.5 text-xs text-blue-200"

            return (
              <article
                key={connection.id}
                className={useV2 ? "tt-settings-v2-broker-login-card" : "rounded-xl border border-white/10 bg-black/20 p-4"}
              >
                {useV2 ? (
                  <div className="tt-settings-v2-broker-login-header">
                    <div className="min-w-0">
                      <p className="tt-settings-v2-list-row-title">{connection.label}</p>
                      <p className="tt-settings-v2-list-row-sub">
                        {isConnected ? (
                          <span className="tt-settings-v2-broker-status tt-settings-v2-broker-status--connected">
                            Connected
                          </span>
                        ) : (
                          <span className="tt-settings-v2-broker-status">{connection.status}</span>
                        )}
                        {isConnected ? (
                          <span>
                            {" "}
                            · {brokerAccounts.length} account
                            {brokerAccounts.length === 1 ? "" : "s"}
                          </span>
                        ) : null}
                      </p>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="hidden"
                    aria-expanded={expanded}
                    onClick={() => toggleConnectionExpanded(connection.id)}
                  >
                    {connection.label}
                  </button>
                )}

                {!useV2 ? (
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-white">{connection.label}</p>
                      {isConnected ? (
                        <p className="mt-1 text-sm text-emerald-300">Connected</p>
                      ) : (
                        <p className="mt-1 text-sm text-gray-400">{connection.status}</p>
                      )}
                    </div>
                  </div>
                ) : null}

                {(!useV2 || expanded) ? (
                  <>
                    <div className={`flex flex-wrap gap-2${useV2 ? " mt-3" : " mt-4"}`}>
                      {connection.status === "reconnect_required" ? (
                        <ActionButton
                          type="button"
                          className={SETTINGS_V2_BTN_SECONDARY}
                          disabled={busy}
                          onClick={() => void handleConnect(connection.id)}
                        >
                          Reconnect
                        </ActionButton>
                      ) : null}
                      {isConnected ? (
                        <ActionButton
                          type="button"
                          className={refreshClass}
                          disabled={busy || refreshingId === connection.id}
                          syncing={refreshingId === connection.id}
                          syncingLabel="Refreshing…"
                          onClick={() => void handleRefreshAccounts(connection.id)}
                        >
                          Refresh Accounts
                        </ActionButton>
                      ) : null}
                      <ActionButton
                        type="button"
                        className={
                          useV2
                            ? `${SETTINGS_V2_BTN_DESTRUCTIVE} px-2.5 py-1.5 text-xs`
                            : "rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-xs text-white"
                        }
                        disabled={busy}
                        onClick={() => setDisconnectTargetId(connection.id)}
                      >
                        Disconnect
                      </ActionButton>
                    </div>

                    {isConnected ? (
                      <div className="mt-4 border-t border-[color:var(--tt-border)] pt-3">
                        {accountsState === "reconnect_required" ? (
                          <p className={useV2 ? SETTINGS_V2_ERROR : "mt-2 text-sm text-amber-200"}>
                            Authorization expired for this connection. Reconnect to continue.
                          </p>
                        ) : !payload ? (
                          <p className={useV2 ? SETTINGS_V2_EMPTY : "mt-2 text-sm text-gray-400"}>
                            Loading accounts…
                          </p>
                        ) : brokerAccounts.length === 0 ? (
                          <p className={useV2 ? SETTINGS_V2_EMPTY : "mt-2 text-sm text-gray-400"}>
                            No accounts discovered yet. Try Refresh Accounts.
                          </p>
                        ) : (
                          <ul className="mt-2 space-y-2">
                            {brokerAccounts.map((row) => {
                              const label =
                                row.externalAccountName?.trim() ||
                                `Account ${maskBrokerIdentifier(row.externalAccountId)}`
                              const linked = Boolean(row.tradetraxsAccountId)
                              return (
                                <li key={row.id} className={accountRowClass}>
                                  <div className="min-w-0 flex-1">
                                    <p className="tt-settings-v2-list-row-title">{label}</p>
                                    <p className="tt-settings-v2-list-row-sub">
                                      Ref {maskBrokerIdentifier(row.externalAccountId)}
                                    </p>
                                    {linked ? (
                                      <>
                                        <p className="tt-settings-v2-list-row-sub">
                                          Linked →{" "}
                                          {row.tradetraxsAccountName ?? "Trading account"}
                                        </p>
                                        <p className="tt-settings-v2-list-row-sub">
                                          {formatLastSynced(row.lastSyncSuccessAt)}
                                        </p>
                                      </>
                                    ) : (
                                      <p className="tt-settings-v2-list-row-sub">Not linked</p>
                                    )}
                                  </div>
                                  <div className="tt-settings-v2-broker-account-row__actions">
                                    {linked ? (
                                      <ActionButton
                                        type="button"
                                        className={importClass}
                                        disabled={busy || syncingMappingId === row.id}
                                        syncing={syncingMappingId === row.id}
                                        syncingLabel="Importing…"
                                        onClick={() => void handleSyncTrades(connection.id, row)}
                                      >
                                        Import Trades
                                      </ActionButton>
                                    ) : null}
                                    <ActionButton
                                      type="button"
                                      className={manageClass}
                                      disabled={busy}
                                      onClick={() => void openLinkModal(connection.id, row)}
                                    >
                                      {linked ? "Manage link" : "Link Account"}
                                    </ActionButton>
                                  </div>
                                </li>
                              )
                            })}
                          </ul>
                        )}
                      </div>
                    ) : null}
                  </>
                ) : null}
              </article>
            )
          })}
        </div>
      )}

      {syncFeedback ? (
        <p className={useV2 ? SETTINGS_V2_STATUS_POSITIVE : "text-sm text-emerald-200/90"}>
          {syncFeedback}
        </p>
      ) : null}

      {linkTarget && linkMode === "create" && brokerCreateInitial ? (
        <CreateAccountModal
          open
          dialogTitle="Create & link trading account"
          dialogSubtitle="Set up your TradeTraxs account, then we will link this Tradovate account."
          saveLabel="Create & link"
          overlayClassName="z-[100]"
          initialAccount={brokerCreateInitial}
          brokerContext={{
            brokerName: "Tradovate",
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
        useV2 ? (
          <BrokerLinkExistingModal
            brokerLabel="Tradovate"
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
        ) : (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay px-4 ui-theme-backdrop">
            <div className="tt-pres-overlay-panel w-full max-w-md rounded-[var(--tt-radius-xl)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-5 text-[color:var(--tt-text)] shadow-[var(--tt-shadow-elevated)]">
              <h4 className="text-sm font-semibold text-[color:var(--tt-text)]">
                Link Tradovate account
              </h4>
              <p className="mt-1 text-sm text-[color:var(--tt-text-secondary)]">
                {brokerDisplayName}
              </p>
              <button
                type="button"
                className="tt-v2-btn-secondary mt-4 rounded-[var(--tt-radius-md)] px-3 py-1.5 text-xs"
                onClick={() => setLinkMode("create")}
              >
                Create new trading account
              </button>
              <select
                className="tt-pres-overlay-field mt-4 w-full rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border-strong)] bg-[color:var(--tt-surface-nested)] px-3 py-2 text-sm text-[color:var(--tt-text)]"
                value={selectedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
              >
                <option value="">Select trading account…</option>
                {ownedAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              <div className="mt-5 flex justify-end gap-2">
                <ActionButton
                  type="button"
                  className="rounded-lg px-3 py-2 text-sm text-gray-300"
                  disabled={busy}
                  onClick={() => setLinkTarget(null)}
                >
                  Cancel
                </ActionButton>
                <ActionButton
                  type="button"
                  className="rounded-lg bg-blue-600 px-3 py-2 text-sm text-white"
                  disabled={busy || !selectedAccountId}
                  syncing={busy}
                  syncingLabel="Linking…"
                  onClick={() => void submitLinkExisting()}
                >
                  Link account
                </ActionButton>
              </div>
            </div>
          </div>
        )
      ) : null}

      {disconnectTargetId ? (
        <div className="tt-settings-v2-modal-overlay" role="dialog" aria-modal="true">
          <div className="tt-settings-v2-modal-panel">
            <h4 className="tt-settings-v2-list-row-title">Disconnect Tradovate?</h4>
            <p className={SETTINGS_V2_HELP}>
              This removes the broker connection and account mappings for this login.
              TradeTraxs journal accounts and trades already imported stay in your journal.
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                className={SETTINGS_V2_BTN_SECONDARY}
                disabled={busy}
                onClick={() => setDisconnectTargetId(null)}
              >
                Cancel
              </button>
              <ActionButton
                type="button"
                className={SETTINGS_V2_BTN_DESTRUCTIVE}
                disabled={busy}
                syncing={busy}
                syncingLabel="Disconnecting…"
                onClick={() => void confirmDisconnect()}
              >
                Disconnect
              </ActionButton>
            </div>
          </div>
        </div>
      ) : null}

      {error ? (
        <p className={`mt-3 ${useV2 ? SETTINGS_V2_ERROR : "text-sm text-red-300"}`}>{error}</p>
      ) : null}
    </Root>
  )
}
