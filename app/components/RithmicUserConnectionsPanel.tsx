"use client"

import { useCallback, useEffect, useState } from "react"
import ActionButton from "@/app/components/ui/ActionButton"
import { formatRithmicConnectionStatusLabel } from "@/lib/integrations/rithmic/rithmicConnectionStatusLabel"
import { supabaseBearerHeaders } from "@/lib/supabaseBearerFetch"
import { toUserFacingErrorMessage } from "@/lib/userFacingError"
import {
  SETTINGS_V2_BTN_DESTRUCTIVE,
  SETTINGS_V2_BTN_PRIMARY,
  SETTINGS_V2_BTN_SECONDARY,
  SETTINGS_V2_ERROR,
  SETTINGS_V2_GROUP_DESC,
  SETTINGS_V2_INPUT,
  SETTINGS_V2_LABEL,
} from "@/app/components/settings/settingsV2Chrome"

type ConnectMeta = {
  userConnectEnabled: boolean
  showConnectUi: boolean
  apiEnvironment: string
  credentialModelStatus: string
  productionUserAuthConfirmed: boolean
}

type RithmicConnection = {
  id: string
  label: string
  connected: boolean
  status: string
  api_environment: string | null
}

export default function RithmicUserConnectionsPanel({
  userId,
  embedded = false,
  settingsV2 = false,
  onConnectionsChanged,
}: {
  userId: string | undefined
  embedded?: boolean
  settingsV2?: boolean
  onConnectionsChanged?: () => void
}) {
  const [meta, setMeta] = useState<ConnectMeta | null>(null)
  const [connections, setConnections] = useState<RithmicConnection[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [systemName, setSystemName] = useState("")
  const [systemChoices, setSystemChoices] = useState<string[]>([])
  const [reconnectId, setReconnectId] = useState<string | null>(null)

  const clearSecrets = useCallback(() => {
    setPassword("")
  }, [])

  const loadConnections = useCallback(async () => {
    if (!userId) {
      setConnections([])
      return
    }
    const headers = await supabaseBearerHeaders()
    const res = await fetch("/api/integrations/rithmic/connections", { headers })
    if (!res.ok) return
    const body = (await res.json()) as { connections: RithmicConnection[] }
    setConnections(body.connections ?? [])
  }, [userId])

  const refresh = useCallback(async () => {
    if (!userId) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const headers = await supabaseBearerHeaders()
      const [metaRes] = await Promise.all([
        fetch("/api/integrations/rithmic/connect", { headers }),
        loadConnections(),
      ])
      if (metaRes.ok) {
        setMeta((await metaRes.json()) as ConnectMeta)
      }
    } finally {
      setLoading(false)
    }
  }, [userId, loadConnections])

  useEffect(() => {
    void refresh()
  }, [refresh])

  if (!userId || loading) return null
  if (!meta?.showConnectUi && connections.length === 0) return null

  async function submitConnect() {
    if (!userId) return
    setBusy(true)
    setError(null)
    try {
      const headers = {
        ...(await supabaseBearerHeaders()),
        "Content-Type": "application/json",
      }
      const res = await fetch("/api/integrations/rithmic/connect", {
        method: "POST",
        headers,
        body: JSON.stringify({
          username: username.trim(),
          password,
          systemName: systemName.trim() || undefined,
          reconnectConnectionId: reconnectId ?? undefined,
        }),
      })
      const data = (await res.json()) as {
        ok?: boolean
        code?: string
        userMessage?: string
        systemNames?: string[]
        connectionId?: string
      }
      clearSecrets()

      if (data.code === "system_selection_required" && data.systemNames?.length) {
        setSystemChoices(data.systemNames)
        setShowForm(true)
        setError(null)
        return
      }

      if (!res.ok || !data.ok) {
        throw new Error(data.userMessage ?? "Could not connect Rithmic.")
      }

      setShowForm(false)
      setSystemChoices([])
      setSystemName("")
      setUsername("")
      setReconnectId(null)
      await loadConnections()
      onConnectionsChanged?.()
    } catch (err) {
      setError(toUserFacingErrorMessage(err, "Could not connect Rithmic."))
    } finally {
      setBusy(false)
      clearSecrets()
    }
  }

  async function disconnect(connectionId: string) {
    setBusy(true)
    setError(null)
    try {
      const headers = await supabaseBearerHeaders()
      const res = await fetch(
        `/api/integrations/rithmic/connections/${connectionId}/disconnect`,
        { method: "POST", headers }
      )
      if (!res.ok) throw new Error("Could not disconnect.")
      await loadConnections()
      onConnectionsChanged?.()
    } catch (err) {
      setError(toUserFacingErrorMessage(err, "Could not disconnect Rithmic."))
    } finally {
      setBusy(false)
    }
  }

  function openReconnect(connection: RithmicConnection) {
    setReconnectId(connection.id)
    setShowForm(true)
    setSystemChoices([])
    setSystemName("")
    clearSecrets()
  }

  const wrapperClass = settingsV2
    ? "space-y-4 border-t border-[color:var(--tt-border)] pt-4"
    : embedded
      ? "space-y-4"
      : "mt-6 space-y-4 border-t border-white/10 pt-6"

  const connectBtnClass = settingsV2
    ? `${SETTINGS_V2_BTN_SECONDARY} w-auto px-3 py-2 text-sm`
    : "tt-broker-btn-primary rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500"
  const disconnectBtnClass = settingsV2
    ? `${SETTINGS_V2_BTN_DESTRUCTIVE} px-2.5 py-1.5 text-xs`
    : "tt-broker-btn-neutral rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-xs text-white"
  const reconnectBtnClass = settingsV2
    ? `${SETTINGS_V2_BTN_SECONDARY} px-2.5 py-1.5 text-xs`
    : "tt-broker-btn-reconnect rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-100"
  const connectionCardClass = settingsV2
    ? "tt-settings-v2-broker-login-card flex flex-wrap items-center justify-between gap-2"
    : "tt-broker-connection-card flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-3"
  const formPanelClass = settingsV2
    ? "tt-settings-v2-broker-login-card"
    : "tt-broker-form-panel rounded-xl border border-white/10 bg-black/25 p-4"
  const fieldInputClass = settingsV2
    ? `${SETTINGS_V2_INPUT} mt-1 w-full text-sm`
    : "mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
  const fieldLabelClass = settingsV2 ? SETTINGS_V2_LABEL : "text-xs text-gray-400"
  const cancelBtnClass = settingsV2
    ? `${SETTINGS_V2_BTN_SECONDARY} px-3 py-2 text-sm`
    : "rounded-lg px-3 py-2 text-sm text-gray-400"
  const submitBtnClass = settingsV2
    ? `${SETTINGS_V2_BTN_PRIMARY} w-auto px-4 py-2 text-sm`
    : "tt-broker-btn-primary rounded-lg bg-blue-600 px-4 py-2 text-sm text-white"

  return (
    <div className={wrapperClass}>
      {!embedded ? (
        <div>
          <h3 className="text-base font-semibold text-white">Connect Rithmic</h3>
          <p className="mt-1 text-sm text-white/60">
            Sign in with your Rithmic credentials. Your password is sent once over HTTPS for
            connect and import and is not saved in your browser.
            {meta?.apiEnvironment === "test" ? (
              <span className="mt-1 block text-amber-200/80">
                Test environment only — use test credentials until production access is
                available.
              </span>
            ) : null}
          </p>
        </div>
      ) : null}

      {error ? (
        <p className={settingsV2 ? SETTINGS_V2_ERROR : "text-sm text-red-300"}>{error}</p>
      ) : null}

      {meta?.showConnectUi ? (
        <div className="flex flex-wrap gap-3">
          <ActionButton
            type="button"
            className={connectBtnClass}
            disabled={busy}
            onClick={() => {
              setReconnectId(null)
              setShowForm(true)
            }}
          >
            {connections.length > 0 ? "+ Connect Another Rithmic Login" : "Connect Rithmic"}
          </ActionButton>
        </div>
      ) : null}

      {connections.length > 0 ? (
        <ul className="space-y-2">
          {connections.map((c) => (
            <li
              key={c.id}
              className={connectionCardClass}
            >
              <div>
                <p
                  className={
                    settingsV2 ? "tt-settings-v2-list-row-title text-sm" : "text-sm text-white"
                  }
                >
                  {c.label}
                </p>
                <p
                  className={
                    settingsV2 ? "tt-settings-v2-list-row-sub" : "text-xs text-gray-400"
                  }
                >
                  {formatRithmicConnectionStatusLabel(c.status)}
                </p>
              </div>
              <div className="flex gap-2">
                {c.status === "reconnect_required" ? (
                  <ActionButton
                    type="button"
                    className={reconnectBtnClass}
                    disabled={busy}
                    onClick={() => openReconnect(c)}
                  >
                    Reconnect
                  </ActionButton>
                ) : null}
                <ActionButton
                  type="button"
                  className={disconnectBtnClass}
                  disabled={busy}
                  onClick={() => void disconnect(c.id)}
                >
                  Disconnect
                </ActionButton>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {showForm ? (
        <div className={formPanelClass}>
          <h4
            className={
              settingsV2 ? "tt-settings-v2-list-row-title" : "text-sm font-medium text-white"
            }
          >
            {reconnectId ? "Reconnect Rithmic" : "Connect Rithmic"}
          </h4>
          {settingsV2 ? (
            <p className={`${SETTINGS_V2_GROUP_DESC} mt-1`}>
              Sign in with your Rithmic credentials. Your password is sent once over HTTPS and
              is not saved in your browser.
            </p>
          ) : null}
          <div className="mt-3 space-y-3">
            <label className="block">
              <span className={fieldLabelClass}>Rithmic username</span>
              <input
                type="text"
                autoComplete="username"
                className={fieldInputClass}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </label>
            <label className="block">
              <span className={fieldLabelClass}>Rithmic password</span>
              <input
                type="password"
                autoComplete="current-password"
                className={fieldInputClass}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            {systemChoices.length > 0 ? (
              <label className="block">
                <span className={fieldLabelClass}>Rithmic system</span>
                <select
                  className={fieldInputClass}
                  value={systemName}
                  onChange={(e) => setSystemName(e.target.value)}
                >
                  <option value="">Select system…</option>
                  {systemChoices.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              className={cancelBtnClass}
              onClick={() => {
                setShowForm(false)
                clearSecrets()
                setReconnectId(null)
              }}
            >
              Cancel
            </button>
            <ActionButton
              type="button"
              className={submitBtnClass}
              disabled={busy || !username.trim() || !password}
              onClick={() => void submitConnect()}
            >
              {busy ? "Verifying…" : reconnectId ? "Reconnect" : "Connect"}
            </ActionButton>
          </div>
        </div>
      ) : null}
    </div>
  )
}
