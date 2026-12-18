"use client"

import AuthPasswordInput from "@/app/components/ui/AuthPasswordInput"
import {
  SETTINGS_V2_ACTIONS_ROW,
  SETTINGS_V2_BODY_MUTED,
  SETTINGS_V2_BTN_DESTRUCTIVE,
  SETTINGS_V2_BTN_PRIMARY,
  SETTINGS_V2_BTN_SECONDARY,
  SETTINGS_V2_CARD,
  SETTINGS_V2_CARD_PAD,
  SETTINGS_V2_FORM_STACK_WIDE,
  SETTINGS_V2_GROUP_DESC,
  SETTINGS_V2_GROUP_TITLE,
  SETTINGS_V2_INPUT,
  SETTINGS_V2_LABEL,
  SETTINGS_V2_READONLY,
  SETTINGS_V2_STACK,
  SETTINGS_V2_SUBDIVIDER,
} from "@/app/components/settings/settingsV2Chrome"

export type SettingsAccountSecurityProps = {
  email: string | null | undefined
  isGoogleCreateFlow: boolean
  isGoogleUpdateFlow: boolean
  newPassword: string
  confirmPassword: string
  onNewPasswordChange: (value: string) => void
  onConfirmPasswordChange: (value: string) => void
  savingPassword: boolean
  onCreatePasswordClick: () => void
  onUpdatePassword: () => void
  onSignOut: () => void
  onExportData: () => void
  exportingData?: boolean
  onDeleteAccountClick: () => void
}

export default function SettingsAccountSecurity({
  email,
  isGoogleCreateFlow,
  isGoogleUpdateFlow,
  newPassword,
  confirmPassword,
  onNewPasswordChange,
  onConfirmPasswordChange,
  savingPassword,
  onCreatePasswordClick,
  onUpdatePassword,
  onSignOut,
  onExportData,
  exportingData = false,
  onDeleteAccountClick,
}: SettingsAccountSecurityProps) {
  const passwordHeading = isGoogleCreateFlow
    ? "Create password"
    : isGoogleUpdateFlow
      ? "Update password"
      : "Change password"

  return (
    <div
      className={`${SETTINGS_V2_STACK} ${SETTINGS_V2_FORM_STACK_WIDE}`}
      data-testid="settings.account"
    >
      <section className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD} space-y-4`}>
        <div>
          <h3 className={SETTINGS_V2_GROUP_TITLE}>Sign-in</h3>
          <p className={SETTINGS_V2_GROUP_DESC}>
            Email and password for this TradeTraxs account.
          </p>
        </div>
        <div>
          <label htmlFor="settings-email" className={SETTINGS_V2_LABEL}>
            Email
          </label>
          <p id="settings-email" className={`${SETTINGS_V2_READONLY} break-all`}>
            {email ?? "—"}
          </p>
        </div>

        <div className={SETTINGS_V2_SUBDIVIDER}>
          <h3 className={SETTINGS_V2_GROUP_TITLE}>{passwordHeading}</h3>
          {isGoogleCreateFlow ? (
            <>
              <p className={SETTINGS_V2_GROUP_DESC}>
                Create a password so you can sign in with Google or email and password.
              </p>
              <button
                type="button"
                onClick={onCreatePasswordClick}
                className={`${SETTINGS_V2_BTN_PRIMARY} w-full sm:w-auto`}
              >
                Create password
              </button>
            </>
          ) : (
            <>
              <p className={SETTINGS_V2_GROUP_DESC}>
                Choose a strong password you have not used elsewhere.
              </p>
              <label htmlFor="settings-new-password" className={SETTINGS_V2_LABEL}>
                New password
              </label>
              <AuthPasswordInput
                id="settings-new-password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => onNewPasswordChange(e.target.value)}
                placeholder="Enter new password"
                className={SETTINGS_V2_INPUT}
              />
              <label htmlFor="settings-confirm-password" className={SETTINGS_V2_LABEL}>
                Confirm password
              </label>
              <AuthPasswordInput
                id="settings-confirm-password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => onConfirmPasswordChange(e.target.value)}
                placeholder="Confirm new password"
                className={SETTINGS_V2_INPUT}
              />
              <button
                type="button"
                onClick={() => void onUpdatePassword()}
                disabled={savingPassword}
                className={`${SETTINGS_V2_BTN_PRIMARY} w-full sm:w-auto`}
              >
                {savingPassword ? "Updating…" : "Update password"}
              </button>
            </>
          )}
        </div>

        <div className={`${SETTINGS_V2_SUBDIVIDER} flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between`}>
          <p className={SETTINGS_V2_BODY_MUTED}>
            Sign out of TradeTraxs on this browser.
          </p>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className={`${SETTINGS_V2_BTN_SECONDARY} w-full sm:w-auto`}
          >
            Sign out
          </button>
        </div>
      </section>

      <section className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD} space-y-3`}>
        <h3 className={SETTINGS_V2_GROUP_TITLE}>Danger zone</h3>
        <p className={SETTINGS_V2_GROUP_DESC}>
          Export your data as CSV or permanently delete your user account (not individual trading
          accounts).
        </p>
        <div className={SETTINGS_V2_ACTIONS_ROW}>
          <button
            type="button"
            onClick={() => void onExportData()}
            disabled={exportingData}
            className={SETTINGS_V2_BTN_SECONDARY}
          >
            {exportingData ? "Exporting…" : "Export my data (CSV)"}
          </button>
          <button
            type="button"
            onClick={onDeleteAccountClick}
            className={SETTINGS_V2_BTN_DESTRUCTIVE}
          >
            Delete account
          </button>
        </div>
      </section>
    </div>
  )
}