"use client"

import type { RefObject } from "react"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import CustomSelect from "@/app/components/CustomSelect"
import ActionButton from "@/app/components/ui/ActionButton"
import NativeDateInput from "@/app/components/ui/NativeDateInput"
import { TRADER_TYPE_OPTIONS, normalizeTraderType } from "@/lib/traderType"
import { constrainProfileBio } from "@/lib/profileBio"
import { sanitizeUsernameInputForTyping } from "@/lib/profileUsername"
import {
  SETTINGS_V2_BTN_PRIMARY,
  SETTINGS_V2_CARD,
  SETTINGS_V2_CARD_PAD,
  SETTINGS_V2_CONTROL_WIDTH,
  SETTINGS_V2_FORM_GRID,
  SETTINGS_V2_FORM_GRID_2,
  SETTINGS_V2_FORM_GRID_SPAN2,
  SETTINGS_V2_GROUP,
  SETTINGS_V2_GROUP_DESC,
  SETTINGS_V2_GROUP_TITLE,
  SETTINGS_V2_HELP,
  SETTINGS_V2_INPUT,
  SETTINGS_V2_LABEL,
  SETTINGS_V2_PAGE_GRID,
  SETTINGS_V2_PAGE_GRID_2,
  SETTINGS_V2_PAGE_STACK,
  SETTINGS_V2_SELECT_TRIGGER,
  SETTINGS_V2_STACK,
  SETTINGS_V2_STICKY_FOOTER,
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
  return (
    <div className={SETTINGS_V2_PAGE_STACK} data-testid="settings.profile">
      <div className={`${SETTINGS_V2_PAGE_GRID} ${SETTINGS_V2_PAGE_GRID_2}`}>
        <article className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD}`}>
          <div className={`${SETTINGS_V2_STACK}`}>
            <section className={SETTINGS_V2_GROUP}>
              <h3 className={SETTINGS_V2_GROUP_TITLE}>Profile picture</h3>
              <p className={SETTINGS_V2_GROUP_DESC}>
                Shown on your public profile, feed posts, and messages.
              </p>
              <div className="tt-settings-v2-avatar-row">
                <ProfileAvatarImg src={avatarPreview} className="h-20 w-20" />
                <input
                  id="settings-avatar"
                  type="file"
                  accept="image/*"
                  aria-labelledby="settings-avatar-label"
                  onChange={(e) => {
                    avatarCrop.handleFileSelected(e.target.files?.[0])
                    e.target.value = ""
                  }}
                  className="tt-settings-v2-file-input"
                />
              </div>
              <span id="settings-avatar-label" className="sr-only">
                Upload profile picture
              </span>
            </section>

            <div className={`${SETTINGS_V2_FORM_GRID} ${SETTINGS_V2_FORM_GRID_2}`}>
              <section className={SETTINGS_V2_GROUP}>
                <label htmlFor="settings-display-name" className={SETTINGS_V2_LABEL}>
                  Display name
                </label>
                <input
                  id="settings-display-name"
                  value={name}
                  onChange={(e) => onNameChange(e.target.value)}
                  placeholder="How your name appears on TradeTraxs"
                  className={`${SETTINGS_V2_INPUT} ${SETTINGS_V2_CONTROL_WIDTH}`}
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
                  className={`${SETTINGS_V2_INPUT} ${SETTINGS_V2_CONTROL_WIDTH}`}
                />
                <p className={SETTINGS_V2_HELP}>
                  You may change your username up to 2 times on your account.
                </p>
                {atUsernameChangeLimit ? (
                  <p className={`${SETTINGS_V2_HELP} tt-settings-v2-help--warn`}>
                    Maximum username changes reached.
                  </p>
                ) : (
                  <p className={SETTINGS_V2_HELP}>
                    Remaining changes: {remainingUsernameChanges}
                  </p>
                )}
              </section>
            </div>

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
                rows={4}
                className={`${SETTINGS_V2_TEXTAREA} max-w-xl`}
              />
            </section>
          </div>
        </article>

        <article className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD}`}>
          <section className={SETTINGS_V2_GROUP}>
            <h3 className={SETTINGS_V2_GROUP_TITLE}>Trading preferences</h3>
            <p className={SETTINGS_V2_GROUP_DESC}>
              Optional details shown on your public profile.
            </p>
            <div className={`${SETTINGS_V2_FORM_GRID} ${SETTINGS_V2_FORM_GRID_2}`}>
              <div className={SETTINGS_V2_FORM_GRID_SPAN2}>
                <label htmlFor="settings-trading-style" className={SETTINGS_V2_LABEL}>
                  Trading style
                </label>
                <input
                  id="settings-trading-style"
                  value={tradingModel}
                  onChange={(e) => onTradingModelChange(e.target.value)}
                  placeholder="e.g. ICT, scalping, swing"
                  className={`${SETTINGS_V2_INPUT} ${SETTINGS_V2_CONTROL_WIDTH}`}
                />
              </div>
              <section className={SETTINGS_V2_GROUP}>
                <label htmlFor="settings-trader-type" className={SETTINGS_V2_LABEL}>
                  Trader type
                </label>
                <CustomSelect
                  id="settings-trader-type"
                  value={traderType}
                  onChange={(val) => onTraderTypeChange(normalizeTraderType(val))}
                  placeholder="Select trader type (optional)"
                  triggerClassName={`${SETTINGS_V2_SELECT_TRIGGER} ${SETTINGS_V2_CONTROL_WIDTH}`}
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
                  placeholder="e.g. NQ, ES, Gold, BTC, EUR/USD"
                  className={`${SETTINGS_V2_INPUT} ${SETTINGS_V2_CONTROL_WIDTH}`}
                />
              </section>
              <section className={`${SETTINGS_V2_GROUP} ${SETTINGS_V2_FORM_GRID_SPAN2}`}>
                <label htmlFor="settings-started-trading" className={SETTINGS_V2_LABEL}>
                  Started trading date
                </label>
                <NativeDateInput
                  id="settings-started-trading"
                  max={localTodayDate}
                  value={startedTrading}
                  onChange={(e) => onStartedTradingChange(e.target.value)}
                  className={`${SETTINGS_V2_INPUT} ${SETTINGS_V2_CONTROL_WIDTH}`}
                />
              </section>
            </div>
          </section>
        </article>
      </div>

      <p className={SETTINGS_V2_HELP}>
        Private profile visibility is managed under Privacy. Changes here do not affect your
        sign-in email or password.
      </p>

      <div className={SETTINGS_V2_STICKY_FOOTER}>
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