"use client"

import HoldToPermanentlyDeleteButton from "@/app/components/HoldToPermanentlyDeleteButton"
import {
  SETTINGS_V2_BODY,
  SETTINGS_V2_BODY_MUTED,
  SETTINGS_V2_BTN_DESTRUCTIVE,
  SETTINGS_V2_BTN_PRIMARY,
  SETTINGS_V2_BTN_SECONDARY,
  SETTINGS_V2_CARD,
  SETTINGS_V2_STATUS_NEGATIVE,
} from "@/app/components/settings/settingsV2Chrome"

const DELETE_ACCOUNT_FINAL_TITLE = "Are you absolutely sure?"
const DELETE_ACCOUNT_FINAL_MESSAGE =
  "This is your final warning. Holding the button permanently removes your trades, posts, messages, and account data. This cannot be undone. Account deletion may cancel active Stripe subscriptions when a Stripe customer exists; App Store subscriptions must still be managed in Apple Settings. Manage billing in Plan & Billing if you are unsure."

type ExplainerProps = {
  open: boolean
  onCancel: () => void
  onContinue: () => void
}

export function SettingsAccountDeleteExplainer({
  open,
  onCancel,
  onContinue,
}: ExplainerProps) {
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      data-tt-settings-v2
      onClick={onCancel}
      role="presentation"
    >
      <div
        className={`w-full max-w-md p-6 ${SETTINGS_V2_CARD}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-account-explainer-title"
        onClick={(event) => event.stopPropagation()}
        data-testid="settings.delete-account.explainer"
      >
        <h2
          id="delete-account-explainer-title"
          className={`mb-2 text-lg font-semibold ${SETTINGS_V2_STATUS_NEGATIVE}`}
        >
          Delete your account?
        </h2>
        <p className={`mb-6 text-sm ${SETTINGS_V2_BODY_MUTED}`}>
          Deleting your TradeTraxs account permanently deletes your account and associated data.
          This cannot be undone.
        </p>
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button type="button" onClick={onCancel} className={SETTINGS_V2_BTN_SECONDARY}>
            Cancel
          </button>
          <button
            type="button"
            onClick={onContinue}
            className={SETTINGS_V2_BTN_DESTRUCTIVE}
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  )
}

type FinalProps = {
  open: boolean
  deleting: boolean
  onCancel: () => void
  onHoldComplete: () => void
}

export function SettingsAccountDeleteFinalConfirm({
  open,
  deleting,
  onCancel,
  onHoldComplete,
}: FinalProps) {
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      data-tt-settings-v2
      onClick={() => {
        if (!deleting) onCancel()
      }}
      role="presentation"
    >
      <div
        className={`w-full max-w-md p-6 ${SETTINGS_V2_CARD}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-account-final-title"
        onClick={(event) => event.stopPropagation()}
        data-testid="settings.delete-account.final"
      >
        <h2 id="delete-account-final-title" className={`mb-2 text-lg font-semibold ${SETTINGS_V2_BODY}`}>
          {DELETE_ACCOUNT_FINAL_TITLE}
        </h2>
        <p className={`mb-6 text-sm ${SETTINGS_V2_BODY_MUTED}`}>{DELETE_ACCOUNT_FINAL_MESSAGE}</p>
        <div className="flex flex-col gap-3">
          <button
            type="button"
            autoFocus
            onClick={onCancel}
            disabled={deleting}
            className={`w-full ${SETTINGS_V2_BTN_PRIMARY}`}
          >
            Keep my account
          </button>
          <HoldToPermanentlyDeleteButton
            disabled={!open || deleting}
            processing={deleting}
            onHoldComplete={onHoldComplete}
          />
        </div>
      </div>
    </div>
  )
}