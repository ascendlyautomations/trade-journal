"use client"

import ActionButton from "@/app/components/ui/ActionButton"
import {
  SETTINGS_V2_BTN_PRIMARY,
  SETTINGS_V2_BTN_SECONDARY,
  SETTINGS_V2_EMPTY,
  SETTINGS_V2_ERROR,
  SETTINGS_V2_GROUP_DESC,
  SETTINGS_V2_INPUT,
  SETTINGS_V2_LABEL,
} from "@/app/components/settings/settingsV2Chrome"

type AccountOption = { id: string; name: string }

type BrokerLinkExistingModalProps = {
  brokerLabel: string
  brokerAccountLabel: string
  accounts: AccountOption[]
  loading: boolean
  loadError: string | null
  selectedAccountId: string
  onSelectAccountId: (id: string) => void
  busy: boolean
  onSwitchToCreate: () => void
  onClose: () => void
  onConfirm: () => void
}

export default function BrokerLinkExistingModal({
  brokerLabel,
  brokerAccountLabel,
  accounts,
  loading,
  loadError,
  selectedAccountId,
  onSelectAccountId,
  busy,
  onSwitchToCreate,
  onClose,
  onConfirm,
}: BrokerLinkExistingModalProps) {
  return (
    <div
      className="tt-settings-v2-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="broker-link-existing-title"
    >
      <div className="tt-settings-v2-modal-panel">
        <h4 id="broker-link-existing-title" className="tt-settings-v2-list-row-title">
          Link {brokerLabel} account
        </h4>
        <p className={SETTINGS_V2_GROUP_DESC}>{brokerAccountLabel}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            className={SETTINGS_V2_BTN_SECONDARY}
            onClick={onSwitchToCreate}
          >
            Create new trading account
          </button>
        </div>
        <label className={`${SETTINGS_V2_LABEL} mt-4 block`} htmlFor="broker-link-select">
          TradeTraxs account
        </label>
        {loadError ? (
          <p className={SETTINGS_V2_ERROR}>{loadError}</p>
        ) : loading ? (
          <p className={SETTINGS_V2_EMPTY}>Loading eligible accounts…</p>
        ) : accounts.length === 0 ? (
          <p className={SETTINGS_V2_EMPTY}>
            No eligible accounts to link. Backtesting and view-only accounts may be
            excluded. Create a trading account under Trading Accounts or use Create
            New Account instead.
          </p>
        ) : (
          <select
            id="broker-link-select"
            className={SETTINGS_V2_INPUT}
            value={selectedAccountId}
            onChange={(e) => onSelectAccountId(e.target.value)}
          >
            <option value="">Select trading account…</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        )}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className={SETTINGS_V2_BTN_SECONDARY} disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <ActionButton
            type="button"
            className={SETTINGS_V2_BTN_PRIMARY}
            disabled={busy || !selectedAccountId || accounts.length === 0}
            syncing={busy}
            syncingLabel="Linking…"
            onClick={() => void onConfirm()}
          >
            Link account
          </ActionButton>
        </div>
      </div>
    </div>
  )
}