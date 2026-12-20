"use client"

import { useRef, type RefObject } from "react"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import CustomSelect from "@/app/components/CustomSelect"
import ActionButton from "@/app/components/ui/ActionButton"
import SettingsProfileDateField from "@/app/components/settings/SettingsProfileDateField"
import { TRADER_TYPE_OPTIONS, normalizeTraderType } from "@/lib/traderType"
import { constrainProfileBio } from "@/lib/profileBio"
import {
  MAX_PROFILE_USERNAME_CHANGES,
  sanitizeUsernameInputForTyping,
} from "@/lib/profileUsername"
import {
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
  SETTINGS_V2_PROFILE_FIELD_STACK,
  SETTINGS_V2_PROFILE_FOOTER,
  SETTINGS_V2_PROFILE_FORM,
  SETTINGS_V2_PROFILE_INPUT,
  SETTINGS_V2_PROFILE_PHOTO_ROW,
  SETTINGS_V2_PROFILE_SECTION_HEADING,
  SETTINGS_V2_SELECT_TRIGGER,
  SETTINGS_V2_TEXTAREA,
} from "@/app/components/settings/settingsV2Chrome"

type AvatarCropApi = {
  handleFileSelected: (file: File | undefined) => void
}

export type SettingsProfileEditorProps = {
  avatarPreview: string | null
  avatarCrop: AvatarCropApi
  name: string
  onNameChange: (value: string) => void
  username: string
  onUsernameChange: (value: string) => void
  bio: string
  bioTextareaRef: RefObject<HTMLTextAreaElement | null>
  onBioChange: (value: string) => void
  tradingModel: string
  onTradingModelChange: (value: string) => void
  traderType: string
  onTraderTypeChange: (value: string) => void
  primaryMarket: string
  onPrimaryMarketChange: (value: string) => void
  startedTrading: string
  localTodayDate: string
  onStartedTradingChange: (value: string) => void
  remainingUsernameChanges: number
  atUsernameChangeLimit: boolean
  invalidStartedTradingDate: boolean
  savingProfile: boolean
  onSave: () => void
}

const fieldInputClass = `${SETTINGS_V2_INPUT} ${SETTINGS_V2_PROFILE_INPUT}`

export default function SettingsProfileEditor({
  avatarPreview,
  avatarCrop,
  name,
  onNameChange,
  username,
  onUsernameChange,
  bio,
  bioTextareaRef,
  onBioChange,
  tradingModel,
  onTradingModelChange,
  traderType,
  onTraderTypeChange,
  primaryMarket,
  onPrimaryMarketChange,
  startedTrading,
  localTodayDate,
  onStartedTradingChange,
  remainingUsernameChanges,
  atUsernameChangeLimit,
  invalidStartedTradingDate,
  savingProfile,
  onSave,
}: SettingsProfileEditorProps) {
  const avatarInputRef = useRef<HTMLInputElement>(null)

  const usernameRemainingCopy = atUsernameChangeLimit
    ? "No username changes remaining."
    : `Username changes remaining: ${remainingUsernameChanges} of ${MAX_PROFILE_USERNAME_CHANGES}`

  return (
    <article
      className={`tt-mobile-web-form ${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD_COMPACT} ${SETTINGS_V2_PROFILE_CARD} ${SETTINGS_V2_PROFILE_FORM}`}
      data-testid="settings.profile"
    >
      <div className={SETTINGS_V2_PROFILE_PHOTO_ROW}>
        <ProfileAvatarImg src={avatarPreview} className="h-20 w-20 shrink-0" />
        <button
          type="button"
          className={`${SETTINGS_V2_BTN_SECONDARY} shrink-0 px-4 py-2 text-sm font-medium`}
          onClick={() => avatarInputRef.current?.click()}
        >
          Change photo
        </button>
        <input
          ref={avatarInputRef}
          id="settings-avatar"
          type="file"
          accept="image/*"
          className="tt-settings-v2-file-input"
          aria-hidden
          tabIndex={-1}
          onChange={(e) => {
            avatarCrop.handleFileSelected(e.target.files?.[0])
            e.target.value = ""
          }}
        />
      </div>

      <div className={SETTINGS_V2_PROFILE_COLUMNS}>
        <div className="min-w-0">
          <h3 className={SETTINGS_V2_PROFILE_SECTION_HEADING}>Personal information</h3>
          <div className={SETTINGS_V2_PROFILE_FIELD_STACK}>
            <section className={SETTINGS_V2_GROUP}>
              <label htmlFor="settings-display-name" className={SETTINGS_V2_LABEL}>
                Display name
              </label>
              <input
                id="settings-display-name"
                value={name}
                onChange={(e) => onNameChange(e.target.value)}
                placeholder="How your name appears on TradeTraxs"
                className={fieldInputClass}
                autoComplete="name"
              />
            </section>

            <section className={SETTINGS_V2_GROUP}>
              <label htmlFor="settings-username" className={SETTINGS_V2_LABEL}>
                Username
              </label>
              <input
                id="settings-username"
                value={username}
                onChange={(e) =>
                  onUsernameChange(sanitizeUsernameInputForTyping(e.target.value))
                }
                placeholder="username"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                inputMode="text"
                disabled={atUsernameChangeLimit}
                className={fieldInputClass}
              />
              <p
                className={`${SETTINGS_V2_HELP} text-xs leading-snug${
                  atUsernameChangeLimit ? " tt-settings-v2-help--warn" : ""
                }`}
              >
                {usernameRemainingCopy}
              </p>
            </section>

            <section className={SETTINGS_V2_GROUP}>
              <label htmlFor="settings-bio" className={SETTINGS_V2_LABEL}>
                Bio
              </label>
              <textarea
                ref={bioTextareaRef}
                id="settings-bio"
                value={bio}
                onChange={(e) => onBioChange(constrainProfileBio(e.target.value))}
                placeholder="Tell others about your trading"
                rows={3}
                className={`${SETTINGS_V2_TEXTAREA} ${SETTINGS_V2_PROFILE_INPUT}`}
              />
            </section>
          </div>
        </div>

        <div className="min-w-0">
          <h3 className={SETTINGS_V2_PROFILE_SECTION_HEADING}>Trading preferences</h3>
          <div className={SETTINGS_V2_PROFILE_FIELD_STACK}>
            <section className={SETTINGS_V2_GROUP}>
              <label htmlFor="settings-trading-style" className={SETTINGS_V2_LABEL}>
                Trading style
              </label>
              <input
                id="settings-trading-style"
                value={tradingModel}
                onChange={(e) => onTradingModelChange(e.target.value)}
                placeholder="e.g. ICT, scalping, swing"
                className={fieldInputClass}
              />
            </section>

            <section className={SETTINGS_V2_GROUP}>
              <label htmlFor="settings-trader-type" className={SETTINGS_V2_LABEL}>
                Trader type
              </label>
              <CustomSelect
                id="settings-trader-type"
                value={traderType}
                onChange={(val) => onTraderTypeChange(normalizeTraderType(val))}
                placeholder="Optional"
                triggerClassName={`${SETTINGS_V2_SELECT_TRIGGER} ${SETTINGS_V2_PROFILE_INPUT}`}
                options={TRADER_TYPE_OPTIONS.map((option) => ({
                  label: option,
                  value: option,
                }))}
              />
            </section>

            <section className={SETTINGS_V2_GROUP}>
              <label htmlFor="settings-primary-market" className={SETTINGS_V2_LABEL}>
                Primary market
              </label>
              <input
                id="settings-primary-market"
                value={primaryMarket}
                onChange={(e) => onPrimaryMarketChange(e.target.value)}
                placeholder="e.g. NQ, ES"
                className={fieldInputClass}
              />
            </section>

            <section className={SETTINGS_V2_GROUP}>
              <label htmlFor="settings-started-trading" className={SETTINGS_V2_LABEL}>
                Started trading
              </label>
              <SettingsProfileDateField
                id="settings-started-trading"
                max={localTodayDate}
                value={startedTrading}
                onChange={onStartedTradingChange}
              />
            </section>
          </div>
        </div>
      </div>

      <div className={SETTINGS_V2_PROFILE_FOOTER}>
        <ActionButton
          type="button"
          onClick={() => void onSave()}
          disabled={invalidStartedTradingDate}
          syncing={savingProfile}
          syncingLabel="Saving…"
          className={SETTINGS_V2_BTN_PRIMARY}
        >
          Save changes
        </ActionButton>
      </div>
    </article>
  )
}