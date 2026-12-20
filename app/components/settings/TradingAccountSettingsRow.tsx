"use client"

import type { TradingAccountListItem } from "@/lib/tradingAccounts"
import { tradingAccountDisplayTitle } from "@/lib/tradingAccounts"
import SettingsV2ActionsMenu from "@/app/components/settings/SettingsV2ActionsMenu"
import {
  tradingAccountBalanceLabel,
  tradingAccountCategoryLabel,
  tradingAccountFilterStatusLabel,
  tradingAccountIdentifierLabel,
  tradingAccountModeBadgeKind,
  tradingAccountModeBadgeLabel,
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
  const modeBadge = tradingAccountModeBadgeKind(account)
  const modeLabel = tradingAccountModeBadgeLabel(account)
  const balanceLabel = tradingAccountBalanceLabel(account)
  const identifier = tradingAccountIdentifierLabel(account)
  const categoryLabel = tradingAccountCategoryLabel(account)
  const statusLabel = tradingAccountFilterStatusLabel(account, {
    confirmedFree,
  })
  const busy = togglingId === account.id
  const isEditingNote = noteEditingAccount?.id === account.id
  const noteText = account.note?.trim() ?? ""
  const savingNote = savingNoteId === account.id
  const editLocked = Boolean(account.graduated_to_account_id)

  if (isEditingNote) {
    return (
      <article
        className={`tt-settings-v2-account-row tt-settings-v2-account-row--compact${
          nested ? " tt-settings-v2-account-row--nested" : ""
        }`}
        data-account-id={account.id}
      >
        <div className={`${SETTINGS_V2_GROUP} w-full`}>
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
              {savingNote ? "Saving…" : "Save note"}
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
      </article>
    )
  }

  return (
    <article
      className={`tt-settings-v2-account-row tt-settings-v2-account-row--compact${
        nested ? " tt-settings-v2-account-row--nested" : ""
      }`}
      data-account-id={account.id}
    >
      <div className="tt-settings-v2-account-row-compact__main">
        <div className="tt-settings-v2-account-row-compact__title-line">
          <h4 className="tt-settings-v2-account-row-title truncate">
            {tradingAccountDisplayTitle(account)}
          </h4>
          {modeLabel && modeBadge ? (
            <span
              className={`tt-settings-v2-account-mode-badge tt-settings-v2-account-mode-badge--${modeBadge}`}
            >
              {modeLabel}
            </span>
          ) : null}
          {nested ? (
            <span className="tt-settings-v2-account-row-badge">Archived eval</span>
          ) : null}
        </div>
        <div className="tt-settings-v2-account-row-compact__meta">
          <span>{categoryLabel}</span>
          {balanceLabel ? (
            <>
              <span className="tt-settings-v2-account-row-compact__dot" aria-hidden>
                ·
              </span>
              <span className="tabular-nums">{balanceLabel}</span>
            </>
          ) : null}
          {identifier ? (
            <>
              <span className="tt-settings-v2-account-row-compact__dot" aria-hidden>
                ·
              </span>
              <span>Ref {identifier}</span>
            </>
          ) : null}
        </div>
        {noteText ? (
          <p className={`${SETTINGS_V2_HELP} mt-1 line-clamp-2`}>{noteText}</p>
        ) : null}
      </div>

      <div className="tt-settings-v2-account-row-compact__aside">
        <span className={`tt-settings-v2-account-status-pill ${STATUS_CLASS[statusLabel]}`}>
          {statusLabel}
        </span>
        <SettingsV2ActionsMenu
          ariaLabel={`Actions for ${account.name}`}
          items={[
            ...( !nested && canUpgradeToFunded
              ? [
                  {
                    id: "upgrade",
                    label: "Upgrade to Funded",
                    tone: "success" as const,
                    onSelect: onUpgradeToFunded,
                  },
                ]
              : []),
            {
              id: "edit",
              label: "Edit account",
              disabled: editLocked,
              onSelect: onEdit,
            },
            {
              id: "note",
              label: noteText ? "Edit note" : "Add note",
              onSelect: onNoteEditor,
            },
            {
              id: "visibility",
              label: busy
                ? "Updating…"
                : account.show_in_account_dropdowns
                  ? "Hide from filters"
                  : "Show in filters",
              disabled: busy,
              onSelect: () => void onToggleFilterVisibility(),
            },
          ]}
        />
      </div>
    </article>
  )
}