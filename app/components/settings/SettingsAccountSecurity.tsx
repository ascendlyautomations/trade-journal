"use client"

import AuthPasswordInput from "@/app/components/ui/AuthPasswordInput"
import SettingsV2SettingRow from "@/app/components/settings/SettingsV2SettingRow"
import {
  SETTINGS_V2_BTN_DESTRUCTIVE,
  SETTINGS_V2_BTN_PRIMARY,
  SETTINGS_V2_BTN_SECONDARY,
  SETTINGS_V2_CARD,
  SETTINGS_V2_CARD_PAD,
  SETTINGS_V2_CONTROL_WIDTH,
  SETTINGS_V2_DANGER_CARD,
  SETTINGS_V2_GROUP_DESC,
  SETTINGS_V2_GROUP_TITLE,
  SETTINGS_V2_INPUT,
  SETTINGS_V2_LABEL,
  SETTINGS_V2_PAGE_GRID,
  SETTINGS_V2_PAGE_GRID_2,
  SETTINGS_V2_PAGE_GRID_2_1,
  SETTINGS_V2_PAGE_STACK,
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
    <div className={SETTINGS_V2_PAGE_STACK} data-testid="settings.account">
      <div
        className={`${SETTINGS_V2_PAGE_GRID} ${SETTINGS_V2_PAGE_GRID_2} ${SETTINGS_V2_PAGE_GRID_2_1}`}
      >
        <section className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD} space-y-4`}>
          <div>
            <h3 className={SETTINGS_V2_GROUP_TITLE}>Account information</h3>
            <p className={SETTINGS_V2_GROUP_DESC}>
              Sign-in email for this TradeTraxs account.
            </p>
          </div>
          <div>
            <label htmlFor="settings-email" className={SETTINGS_V2_LABEL}>
              Email
            </label>
            <p
              id="settings-email"
              className={`${SETTINGS_V2_READONLY} ${SETTINGS_V2_CONTROL_WIDTH} break-all`}
            >
              {email ?? "—"}
            </p>
          </div>
        </section>

        <section className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD} space-y-4`}>
          <div>
            <h3 className={SETTINGS_V2_GROUP_TITLE}>{passwordHeading}</h3>
            {isGoogleCreateFlow ? (
              <p className={SETTINGS_V2_GROUP_DESC}>
                Create a password so you can sign in with Google or email and password.
              </p>
            ) : (
              <p className={SETTINGS_V2_GROUP_DESC}>
                Choose a strong password you have not used elsewhere.
              </p>
            )}
          </div>
          {isGoogleCreateFlow ? (
            <button
              type="button"
              onClick={onCreatePasswordClick}
              className={SETTINGS_V2_BTN_PRIMARY}
            >
              Create password
            </button>
          ) : (
            <div className={`${SETTINGS_V2_STACK} max-w-md`}>
              <div>
                <label htmlFor="settings-new-password" className={SETTINGS_V2_LABEL}>
                  New password
                </label>
                <AuthPasswordInput
                  id="settings-new-password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => onNewPasswordChange(e.target.value)}
                  placeholder="Enter new password"
                  className={`${SETTINGS_V2_INPUT} ${SETTINGS_V2_CONTROL_WIDTH}`}
                />
              </div>
              <div>
                <label htmlFor="settings-confirm-password" className={SETTINGS_V2_LABEL}>
                  Confirm password
                </label>
                <AuthPasswordInput
                  id="settings-confirm-password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => onConfirmPasswordChange(e.target.value)}
                  placeholder="Confirm new password"
                  className={`${SETTINGS_V2_INPUT} ${SETTINGS_V2_CONTROL_WIDTH}`}
                />
              </div>
              <button
                type="button"
                onClick={() => void onUpdatePassword()}
                disabled={savingPassword}
                className={SETTINGS_V2_BTN_PRIMARY}
              >
                {savingPassword ? "Updating…" : "Update password"}
              </button>
            </div>
          )}
        </section>
      </div>

      <section className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD}`}>
        <h3 className={SETTINGS_V2_GROUP_TITLE}>Account management</h3>
        <p className={`${SETTINGS_V2_GROUP_DESC} mb-2`}>
          Export a copy of your data or sign out on this browser.
        </p>
        <SettingsV2SettingRow
          title="Export my data"
          description="Download your TradeTraxs data as CSV files."
        >
          <button
            type="button"
            onClick={() => void onExportData()}
            disabled={exportingData}
            className={SETTINGS_V2_BTN_SECONDARY}
          >
            {exportingData ? "Exporting…" : "Export CSV"}
          </button>
        </SettingsV2SettingRow>
        <SettingsV2SettingRow
          title="Sign out"
          description="End your session in this browser. Your data stays on your account."
        >
          <button
            type="button"
            onClick={() => void onSignOut()}
            className={SETTINGS_V2_BTN_SECONDARY}
          >
            Sign out
          </button>
        </SettingsV2SettingRow>
      </section>

      <section
        className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD} ${SETTINGS_V2_DANGER_CARD} space-y-3`}
      >
        <h3 className={SETTINGS_V2_GROUP_TITLE}>Danger zone</h3>
        <p className={SETTINGS_V2_GROUP_DESC}>
          Permanently delete your user account and associated data. This does not remove individual
          trading accounts from your journal history until deletion completes.
        </p>
        <button
          type="button"
          onClick={onDeleteAccountClick}
          className={SETTINGS_V2_BTN_DESTRUCTIVE}
        >
          Delete account
        </button>
      </section>
    </div>
  )
}