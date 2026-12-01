"use client"

import type { TradingAccountListItem } from "@/lib/tradingAccounts"
import { tradingAccountDisplayTitle } from "@/lib/tradingAccounts"
import {
  tradingAccountCategoryLabel,
  tradingAccountFilterStatusLabel,
  tradingAccountIdentifierLabel,
  tradingAccountModeLabel,
  type TradingAccountFilterStatus,
} from "@/lib/settings/tradingAccountSettingsPresentation"
import {
  SETTINGS_V2_BTN_SECONDARY,
  SETTINGS_V2_GROUP,
  SETTINGS_V2_HELP,
  SETTINGS_V2_INPUT,
  SETTINGS_V2_LABEL,
} from "@/app/components/settings/settingsV2Chrome"

const STATUS_CLASS: Record<TradingAccountFilterStatus, string> = {
  Active: "tt-settings-v2-status--active",
  "View Only": "tt-settings-v2-status--view-only",
  Hidden: "tt-settings-v2-status--hidden",
}

export type TradingAccountSettingsRowProps = {
  account: TradingAccountListItem
  nested?: boolean
  confirmedFree: boolean
  togglingId: string | null
  noteEditingAccount: TradingAccountListItem | null
  savingNoteId: string | null
  canUpgradeToFunded: boolean
  onUpgradeToFunded: () => void
  onEdit: () => void
  onNoteEditor: () => void
  onToggleFilterVisibility: () => void
  onNoteChange: (note: string) => void
  onSaveNote: () => void
  onCancelNote: () => void
}

export default function TradingAccountSettingsRow({
  account,
  nested,
  confirmedFree,
  togglingId,
  noteEditingAccount,
  savingNoteId,
  canUpgradeToFunded,
  onUpgradeToFunded,
  onEdit,
  onNoteEditor,
  onToggleFilterVisibility,
  onNoteChange,
  onSaveNote,
  onCancelNote,
}: TradingAccountSettingsRowProps) {
  const modeLabel = tradingAccountModeLabel(account)
  const identifier = tradingAccountIdentifierLabel(account)
  const statusLabel = tradingAccountFilterStatusLabel(account, {
    confirmedFree,
  })
  const busy = togglingId === account.id
  const isEditingNote = noteEditingAccount?.id === account.id
  const noteText = account.note?.trim() ?? ""
  const savingNote = savingNoteId === account.id
  const editLocked = Boolean(account.graduated_to_account_id)

  return (
    <article
      className={`tt-settings-v2-account-row${nested ? " tt-settings-v2-account-row--nested" : ""}`}
      data-account-id={account.id}
    >
      <div className="tt-settings-v2-account-row-header">
        <h4 className="tt-settings-v2-account-row-title">
          {tradingAccountDisplayTitle(account)}
        </h4>
        {identifier ? (
          <span className="tt-settings-v2-account-row-id">Ref {identifier}</span>
        ) : null}
      </div>
      {nested ? (
        <p className="tt-settings-v2-account-row-badge">Completed evaluation</p>
      ) : null}
      <dl className="tt-settings-v2-account-row-meta">
        <div>
          <dt>Category</dt>
          <dd>{tradingAccountCategoryLabel(account)}</dd>
        </div>
        {modeLabel ? (
          <div>
            <dt>Mode</dt>
            <dd>{modeLabel}</dd>
          </div>
        ) : null}
        <div>
          <dt>Status</dt>
          <dd className={STATUS_CLASS[statusLabel]}>{statusLabel}</dd>
        </div>
      </dl>

      {isEditingNote ? (
        <div className={`${SETTINGS_V2_GROUP} mt-3`}>
          <label className={SETTINGS_V2_LABEL} htmlFor={`note-${account.id}`}>
            Account note
          </label>
          <input
            id={`note-${account.id}`}
            value={noteEditingAccount.note ?? ""}
            onChange={(e) => onNoteChange(e.target.value)}
            placeholder="Note (e.g. blown, passed…)"
            className={SETTINGS_V2_INPUT}
          />
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={savingNote}
              onClick={() => void onSaveNote()}
              className={SETTINGS_V2_BTN_SECONDARY}
            >
              {savingNote ? "Saving…" : "Save"}
            </button>
            <button
              type="button"
              disabled={savingNote}
              onClick={onCancelNote}
              className="tt-settings-v2-link-action"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          {noteText ? (
            <div className="mt-3">
              <p className={SETTINGS_V2_LABEL}>Note</p>
              <p className={`${SETTINGS_V2_HELP} whitespace-pre-wrap`}>{noteText}</p>
            </div>
          ) : null}
          <div className="tt-settings-v2-account-row-actions">
            {!nested && canUpgradeToFunded ? (
              <button
                type="button"
                onClick={onUpgradeToFunded}
                className="tt-settings-v2-chip tt-settings-v2-chip--success"
              >
                Upgrade to Funded
              </button>
            ) : null}
            <button
              type="button"
              onClick={onEdit}
              disabled={editLocked}
              className="tt-settings-v2-chip"
              title={
                editLocked
                  ? "Completed evaluations cannot be edited"
                  : undefined
              }
            >
              Edit
            </button>
            <button
              type="button"
              onClick={onNoteEditor}
              className="tt-settings-v2-chip"
            >
              {noteText ? "Edit note" : "Add note"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void onToggleFilterVisibility()}
              className={`tt-settings-v2-chip${
                account.show_in_account_dropdowns
                  ? " tt-settings-v2-chip--warn"
                  : " tt-settings-v2-chip--success"
              }`}
            >
              {busy
                ? "Updating…"
                : account.show_in_account_dropdowns
                  ? "Hide from filters"
                  : "Show in filters"}
            </button>
          </div>
        </>
      )}
    </article>
  )
}