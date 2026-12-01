"use client"

import AuthPasswordInput from "@/app/components/ui/AuthPasswordInput"
import {
  SETTINGS_V2_BTN_DESTRUCTIVE,
  SETTINGS_V2_BTN_PRIMARY,
  SETTINGS_V2_BTN_SECONDARY,
  SETTINGS_V2_CARD,
  SETTINGS_V2_GROUP_DESC,
  SETTINGS_V2_GROUP_TITLE,
  SETTINGS_V2_INPUT,
  SETTINGS_V2_LABEL,
  SETTINGS_V2_READONLY,
  SETTINGS_V2_STACK,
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
    <div className={SETTINGS_V2_STACK} data-testid="settings.account">
      <section className={SETTINGS_V2_CARD}>
        <h3 className={SETTINGS_V2_GROUP_TITLE}>Login</h3>
        <p className={SETTINGS_V2_GROUP_DESC}>
          Email tied to your TradeTraxs account
        </p>
        <label htmlFor="settings-email" className={SETTINGS_V2_LABEL}>
          Email
        </label>
        <p
          id="settings-email"
          className={`${SETTINGS_V2_READONLY} break-all`}
        >
          {email ?? "—"}
        </p>
      </section>

      <section className={SETTINGS_V2_CARD}>
        <h3 className={SETTINGS_V2_GROUP_TITLE}>{passwordHeading}</h3>
        {isGoogleCreateFlow ? (
          <>
            <p className={SETTINGS_V2_GROUP_DESC}>
              Create a password so you can sign in using either Google or your
              email and password.
            </p>
            <button
              type="button"
              onClick={onCreatePasswordClick}
              className={`tt-mobile-web-form-submit w-full ${SETTINGS_V2_BTN_PRIMARY}`}
            >
              Create password
            </button>
          </>
        ) : isGoogleUpdateFlow ? (
          <>
            <p className={SETTINGS_V2_GROUP_DESC}>
              You can update your password at any time while continuing to sign
              in with either Google or your email and password.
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
            <label
              htmlFor="settings-confirm-password"
              className={SETTINGS_V2_LABEL}
            >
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
              className={`tt-mobile-web-form-submit w-full ${SETTINGS_V2_BTN_PRIMARY}`}
            >
              {savingPassword ? "Updating…" : "Update password"}
            </button>
          </>
        ) : (
          <>
            <p className={SETTINGS_V2_GROUP_DESC}>
              Choose a strong password you have not used elsewhere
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
            <label
              htmlFor="settings-confirm-password"
              className={SETTINGS_V2_LABEL}
            >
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
              className={`tt-mobile-web-form-submit w-full ${SETTINGS_V2_BTN_PRIMARY}`}
            >
              {savingPassword ? "Updating…" : "Update password"}
            </button>
          </>
        )}
      </section>

      <section className={SETTINGS_V2_CARD}>
        <h3 className={SETTINGS_V2_GROUP_TITLE}>Sign out</h3>
        <p className={SETTINGS_V2_GROUP_DESC}>
          Sign out of TradeTraxs on this device
        </p>
        <button
          type="button"
          onClick={() => void onSignOut()}
          className={`w-full ${SETTINGS_V2_BTN_DESTRUCTIVE}`}
        >
          Sign Out
        </button>
      </section>

      <section className={SETTINGS_V2_CARD}>
        <h3 className={SETTINGS_V2_GROUP_TITLE}>Data & account</h3>
        <p className={SETTINGS_V2_GROUP_DESC}>
          Download a CSV export of your TradeTraxs data, or permanently delete your user account
          (not individual trading accounts).
        </p>
        <div className="flex flex-wrap gap-3">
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
            Delete Account
          </button>
        </div>
      </section>
    </div>
  )
}