"use client"

import { useCallback, useEffect, useState } from "react"
import RithmicBrokerAccountsPanel from "@/app/components/RithmicBrokerAccountsPanel"
import RithmicUserConnectionsPanel from "@/app/components/RithmicUserConnectionsPanel"
import { supabaseBearerHeaders } from "@/lib/supabaseBearerFetch"

import {
  SETTINGS_V2_EMPTY,
  SETTINGS_V2_GROUP_DESC,
  SETTINGS_V2_HELP,
} from "@/app/components/settings/settingsV2Chrome"

export default function RithmicIntegrationSettingsSection({
  userId,
  presentation = "legacy",
}: {
  userId?: string
  presentation?: "settings-v2" | "legacy"
}) {
  const useV2 = presentation === "settings-v2"
  const [resolved, setResolved] = useState(false)
  const [visible, setVisible] = useState(false)
  const [testEnvironment, setTestEnvironment] = useState(false)
  const [connectionsRevision, setConnectionsRevision] = useState(0)

  const notifyConnectionsChanged = useCallback(() => {
    setConnectionsRevision((n) => n + 1)
  }, [])

  useEffect(() => {
    if (!userId) {
      setResolved(true)
      setVisible(false)
      return
    }

    void (async () => {
      try {
        const headers = await supabaseBearerHeaders()
        const capabilitiesRes = await fetch("/api/integrations/rithmic/connect", {
          headers,
        })

        let shouldShow = false
        if (capabilitiesRes.ok) {
          const capabilities = (await capabilitiesRes.json()) as {
            showConnectUi?: boolean
            apiEnvironment?: string
          }
          shouldShow = capabilities.showConnectUi === true
          setTestEnvironment(capabilities.apiEnvironment === "test")
        }
        setVisible(shouldShow)
      } catch {
        setVisible(false)
      } finally {
        setResolved(true)
      }
    })()
  }, [userId])

  if (!resolved) {
    return useV2 ? (
      <p className={SETTINGS_V2_EMPTY}>Checking Rithmic availability…</p>
    ) : null
  }

  if (!visible) {
    return useV2 ? (
      <p className={SETTINGS_V2_GROUP_DESC}>
        Rithmic is not available in this environment. Your broker may enable it when
        rollout allows—existing connections continue to use authorized APIs only.
      </p>
    ) : null
  }

  const Root = useV2 ? "div" : "section"
  const rootClass = useV2
    ? "tt-settings-v2-broker-provider space-y-6"
    : "tt-rithmic-broker space-y-6 rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-sm"

  return (
    <Root className={rootClass}>
      {!useV2 ? (
        <div>
          <h2 className="text-lg font-semibold text-white">Rithmic</h2>
          <p className="mt-1 text-sm text-gray-400">
            Connect your Rithmic login, link broker accounts, and import trades on demand.
          </p>
        </div>
      ) : null}
      {testEnvironment ? (
        <p className={useV2 ? SETTINGS_V2_HELP : "tt-rithmic-test-notice mt-2 text-sm text-amber-200/85"}>
          Rithmic is available in the test environment only. Use test credentials until
          production access is enabled.
        </p>
      ) : null}

      <RithmicUserConnectionsPanel
        userId={userId}
        embedded
        settingsV2={useV2}
        onConnectionsChanged={notifyConnectionsChanged}
      />
      <RithmicBrokerAccountsPanel
        userId={userId}
        embedded
        settingsV2={useV2}
        connectionsRevision={connectionsRevision}
      />
    </Root>
  )
}
