"use client"

import AuthPasswordInput from "@/app/components/ui/AuthPasswordInput"
import SettingsV2SettingRow from "@/app/components/settings/SettingsV2SettingRow"
import {
  SETTINGS_V2_BTN_DESTRUCTIVE,
  SETTINGS_V2_BTN_PRIMARY,
  SETTINGS_V2_BTN_SECONDARY,
  SETTINGS_V2_CARD,
  SETTINGS_V2_CARD_PAD_COMPACT,
  SETTINGS_V2_GROUP,
  SETTINGS_V2_HELP,
  SETTINGS_V2_INPUT,
  SETTINGS_V2_LABEL,
  SETTINGS_V2_PROFILE_CARD,
  SETTINGS_V2_PROFILE_COLUMNS,
  SETTINGS_V2_PROFILE_COLUMNS_FLUSH,
  SETTINGS_V2_PROFILE_FIELD_STACK,
  SETTINGS_V2_PROFILE_FORM,
  SETTINGS_V2_PROFILE_INLINE_ACTIONS,
  SETTINGS_V2_PROFILE_INPUT,
  SETTINGS_V2_PROFILE_PANEL_SECTION,
  SETTINGS_V2_PROFILE_SECTION_HEADING,
  SETTINGS_V2_READONLY,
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

const passwordInputClass = `${SETTINGS_V2_INPUT} ${SETTINGS_V2_PROFILE_INPUT}`

function signInMethodCopy(
  isGoogleCreateFlow: boolean,
  isGoogleUpdateFlow: boolean
): string {
  if (isGoogleCreateFlow) {
    return "You sign in with Google. Add a password to also use email and password."
  }
  if (isGoogleUpdateFlow) {
    return "You can sign in with Google or email and password."
  }
  return "You sign in with email and password."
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
    <article
      className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD_COMPACT} ${SETTINGS_V2_PROFILE_CARD} ${SETTINGS_V2_PROFILE_FORM}`}
      data-testid="settings.account"
    >
      <div
        className={`${SETTINGS_V2_PROFILE_COLUMNS} ${SETTINGS_V2_PROFILE_COLUMNS_FLUSH}`}
      >
        <div className="min-w-0">
          <h3 className={SETTINGS_V2_PROFILE_SECTION_HEADING}>Account information</h3>
          <div className={SETTINGS_V2_PROFILE_FIELD_STACK}>
            <section className={SETTINGS_V2_GROUP}>
              <label htmlFor="settings-email" className={SETTINGS_V2_LABEL}>
                Email
              </label>
              <p
                id="settings-email"
                className={`${SETTINGS_V2_READONLY} ${SETTINGS_V2_PROFILE_INPUT} break-all`}
              >
                {email ?? "—"}
              </p>
            </section>
            <section className={SETTINGS_V2_GROUP}>
              <span className={SETTINGS_V2_LABEL}>Sign-in</span>
              <p className={`${SETTINGS_V2_HELP} text-xs leading-snug`}>
                {signInMethodCopy(isGoogleCreateFlow, isGoogleUpdateFlow)}
              </p>
            </section>
          </div>
        </div>

        <div className="min-w-0">
          <h3 className={SETTINGS_V2_PROFILE_SECTION_HEADING}>{passwordHeading}</h3>
          {isGoogleCreateFlow ? (
            <>
              <p className={`${SETTINGS_V2_HELP} mb-3 text-xs leading-snug`}>
                Choose a strong password you have not used elsewhere.
              </p>
              <div className={SETTINGS_V2_PROFILE_INLINE_ACTIONS}>
                <button
                  type="button"
                  onClick={onCreatePasswordClick}
                  className={SETTINGS_V2_BTN_PRIMARY}
                >
                  Create password
                </button>
              </div>
            </>
          ) : (
            <div className={SETTINGS_V2_PROFILE_FIELD_STACK}>
              <section className={SETTINGS_V2_GROUP}>
                <label htmlFor="settings-new-password" className={SETTINGS_V2_LABEL}>
                  New password
                </label>
                <AuthPasswordInput
                  id="settings-new-password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => onNewPasswordChange(e.target.value)}
                  placeholder="Enter new password"
                  className={passwordInputClass}
                />
              </section>
              <section className={SETTINGS_V2_GROUP}>
                <label htmlFor="settings-confirm-password" className={SETTINGS_V2_LABEL}>
                  Confirm password
                </label>
                <AuthPasswordInput
                  id="settings-confirm-password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => onConfirmPasswordChange(e.target.value)}
                  placeholder="Confirm new password"
                  className={passwordInputClass}
                />
              </section>
              <div className={SETTINGS_V2_PROFILE_INLINE_ACTIONS}>
                <button
                  type="button"
                  onClick={() => void onUpdatePassword()}
                  disabled={savingPassword}
                  className={SETTINGS_V2_BTN_PRIMARY}
                >
                  {savingPassword ? "Updating…" : "Update password"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className={SETTINGS_V2_PROFILE_PANEL_SECTION}>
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
          description="End your session in this browser. Your account data is unchanged."
        >
          <button
            type="button"
            onClick={() => void onSignOut()}
            className={SETTINGS_V2_BTN_SECONDARY}
          >
            Sign out
          </button>
        </SettingsV2SettingRow>
      </div>

      <div className={SETTINGS_V2_PROFILE_PANEL_SECTION}>
        <SettingsV2SettingRow
          title="Delete account"
          description="Permanently remove your user account and associated data."
        >
          <button
            type="button"
            onClick={onDeleteAccountClick}
            className={SETTINGS_V2_BTN_DESTRUCTIVE}
          >
            Delete account
          </button>
        </SettingsV2SettingRow>
      </div>
    </article>
  )
}