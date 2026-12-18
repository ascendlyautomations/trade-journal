"use client"

import type { RefObject } from "react"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import CustomSelect from "@/app/components/CustomSelect"
import ActionButton from "@/app/components/ui/ActionButton"
import NativeDateInput from "@/app/components/ui/NativeDateInput"
import { TRADER_TYPE_OPTIONS, normalizeTraderType } from "@/lib/traderType"
import { constrainProfileBio } from "@/lib/profileBio"
import {
  MAX_PROFILE_USERNAME_CHANGES,
  sanitizeUsernameInputForTyping,
} from "@/lib/profileUsername"
import {
  SETTINGS_V2_BTN_PRIMARY,
  SETTINGS_V2_CARD,
  SETTINGS_V2_CARD_PAD_COMPACT,
  SETTINGS_V2_FORM_GRID,
  SETTINGS_V2_FORM_GRID_2,
  SETTINGS_V2_GROUP,
  SETTINGS_V2_GROUP_TITLE,
  SETTINGS_V2_HELP,
  SETTINGS_V2_INPUT,
  SETTINGS_V2_LABEL,
  SETTINGS_V2_PAGE_GRID,
  SETTINGS_V2_PAGE_GRID_2,
  SETTINGS_V2_PAGE_STACK,
  SETTINGS_V2_PROFILE_ACTIONS,
  SETTINGS_V2_PROFILE_FORM,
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
  const usernameRemainingCopy = atUsernameChangeLimit
    ? "No username changes remaining."
    : `Username changes remaining: ${remainingUsernameChanges} of ${MAX_PROFILE_USERNAME_CHANGES}`

  return (
    <div className={SETTINGS_V2_PAGE_STACK} data-testid="settings.profile">
      <div className={`${SETTINGS_V2_PAGE_GRID} ${SETTINGS_V2_PAGE_GRID_2}`}>
        <article
          className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD_COMPACT} ${SETTINGS_V2_PROFILE_FORM}`}
        >
          <h3 className={`${SETTINGS_V2_GROUP_TITLE} mb-3`}>Personal information</h3>
          <div className="tt-settings-v2-avatar-row mb-4">
            <ProfileAvatarImg src={avatarPreview} className="h-20 w-20 shrink-0" />
            <input
              id="settings-avatar"
              type="file"
              accept="image/*"
              aria-labelledby="settings-avatar-label"
              onChange={(e) => {
                avatarCrop.handleFileSelected(e.target.files?.[0])
                e.target.value = ""
              }}
              className="tt-settings-v2-file-input min-w-0 flex-1"
            />
            <span id="settings-avatar-label" className="sr-only">
              Upload profile picture
            </span>
          </div>

          <div className="space-y-3">
            <section className={SETTINGS_V2_GROUP}>
              <label htmlFor="settings-display-name" className={SETTINGS_V2_LABEL}>
                Display name
              </label>
              <input
                id="settings-display-name"
                value={name}
                onChange={(e) => onNameChange(e.target.value)}
                placeholder="How your name appears on TradeTraxs"
                className={`${SETTINGS_V2_INPUT} w-full`}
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
                className={`${SETTINGS_V2_INPUT} w-full`}
              />
              <p
                className={`${SETTINGS_V2_HELP} text-xs${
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
                className={`${SETTINGS_V2_TEXTAREA} w-full max-w-none`}
              />
            </section>
          </div>
        </article>

        <article
          className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD_COMPACT} ${SETTINGS_V2_PROFILE_FORM}`}
        >
          <h3 className={`${SETTINGS_V2_GROUP_TITLE} mb-3`}>Trading preferences</h3>
          <div className={`${SETTINGS_V2_FORM_GRID} ${SETTINGS_V2_FORM_GRID_2}`}>
            <section className={`${SETTINGS_V2_GROUP} col-span-full`}>
              <label htmlFor="settings-trading-style" className={SETTINGS_V2_LABEL}>
                Trading style
              </label>
              <input
                id="settings-trading-style"
                value={tradingModel}
                onChange={(e) => onTradingModelChange(e.target.value)}
                placeholder="e.g. ICT, scalping, swing"
                className={`${SETTINGS_V2_INPUT} w-full max-w-md`}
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
                triggerClassName={SETTINGS_V2_SELECT_TRIGGER}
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
                className={SETTINGS_V2_INPUT}
              />
            </section>
            <section className={`${SETTINGS_V2_GROUP} col-span-full`}>
              <label htmlFor="settings-started-trading" className={SETTINGS_V2_LABEL}>
                Started trading
              </label>
              <NativeDateInput
                id="settings-started-trading"
                max={localTodayDate}
                value={startedTrading}
                onChange={(e) => onStartedTradingChange(e.target.value)}
                className={`${SETTINGS_V2_INPUT} max-w-xs`}
              />
            </section>
          </div>
        </article>
      </div>

      <div className={SETTINGS_V2_PROFILE_ACTIONS}>
        <ActionButton
          type="button"
          onClick={() => void onSave()}
          disabled={invalidStartedTradingDate}
          syncing={savingProfile}
          syncingLabel="Saving…"
          className={`${SETTINGS_V2_BTN_PRIMARY} min-w-[9.5rem]`}
        >
          Save profile
        </ActionButton>
      </div>
    </div>
  )
}