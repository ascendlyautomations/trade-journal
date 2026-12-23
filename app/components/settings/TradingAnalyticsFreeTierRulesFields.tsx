"use client"

import { useEffect, useState, type ReactNode } from "react"
import {
  TRADING_PREFERENCE_SESSIONS,
  type TradingPreferenceGlobal,
  type TradingPreferenceSession,
} from "@/lib/analytics/tradingPreferences"
import {
  TRADING_RULE_WEEKDAYS,
  weekdayDisplayLabel,
  type TradingRuleWeekday,
} from "@/lib/analytics/tradingRuleScope"
import SettingsTradingRulesField from "@/app/components/settings/SettingsTradingRulesField"
import TradingRulesNumericControl from "@/app/components/settings/TradingRulesNumericControl"
import TradingRuleScopeField from "@/app/components/settings/TradingRuleScopeField"
import type { TradingRulesPresentation } from "@/lib/settings/tradingRulesSettingsChrome"
import { tradingRulesChrome } from "@/lib/settings/tradingRulesSettingsChrome"
import {
  parseOptionalInteger,
} from "@/lib/analytics/tradingPreferences"
import TradingRulesCheckboxMultiSelect from "@/app/components/settings/TradingRulesCheckboxMultiSelect"
import { X } from "lucide-react"

type Props = {
  prefs: TradingPreferenceGlobal
  presentation: TradingRulesPresentation
  saving: boolean
  instrumentDraft: string
  onInstrumentDraftChange: (value: string) => void
  onError: (message: string | null) => void
  onPatch: (patch: Partial<TradingPreferenceGlobal>) => void
}

export default function TradingAnalyticsFreeTierRulesFields({
  prefs,
  presentation,
  saving,
  instrumentDraft,
  onInstrumentDraftChange,
  onError,
  onPatch,
}: Props) {
  const chrome = tradingRulesChrome(presentation)

  return (
    <section className={chrome.section}>
      <h3 className={chrome.sectionTitle}>Your rules</h3>
      <p className="text-sm text-[color:var(--tt-text-secondary)]">
        Five rule families are included on TradeTraxs Free. Leave fields blank to keep a rule off.
      </p>

      <RulesField presentation={presentation} label="Preferred trading sessions" infoKey="preferredSessions">
        {presentation === "settings-v2" ? (
          <TradingRulesCheckboxMultiSelect
            options={TRADING_PREFERENCE_SESSIONS.map((session) => ({
              value: session,
              label: session,
            }))}
            selected={prefs.preferredSessions}
            disabled={saving}
            placeholder="Select sessions…"
            emptySelectionLabel="No sessions"
            onChange={(next) => {
              const ordered = TRADING_PREFERENCE_SESSIONS.filter((session) =>
                next.includes(session)
              ) as TradingPreferenceSession[]
              onPatch({ preferredSessions: ordered })
            }}
          />
        ) : (
          <PreferredSessionChips prefs={prefs} saving={saving} chrome={chrome} onPatch={onPatch} />
        )}
      </RulesField>

      <RulesField presentation={presentation} label="Primary instrument" infoKey="primaryInstruments">
        <InstrumentEditor
          prefs={prefs}
          chrome={chrome}
          saving={saving}
          instrumentDraft={instrumentDraft}
          onInstrumentDraftChange={onInstrumentDraftChange}
          onError={onError}
          onPatch={onPatch}
        />
      </RulesField>

      <RulesField presentation={presentation} label="Allowed trading days" infoKey="allowedTradingDays">
        {presentation === "settings-v2" ? (
          <TradingRulesCheckboxMultiSelect
            options={TRADING_RULE_WEEKDAYS.map((day) => ({
              value: day,
              label: weekdayDisplayLabel(day),
            }))}
            selected={prefs.allowedTradingDays}
            disabled={saving}
            placeholder="Select weekdays…"
            emptySelectionLabel="No days"
            onChange={(next) => {
              const ordered = TRADING_RULE_WEEKDAYS.filter((day) =>
                next.includes(day)
              ) as TradingRuleWeekday[]
              onPatch({ allowedTradingDays: ordered })
            }}
          />
        ) : (
          <WeekdayChips prefs={prefs} saving={saving} chrome={chrome} onPatch={onPatch} />
        )}
      </RulesField>

      <NumberRule
        presentation={presentation}
        infoKey="maxTradesPerDay"
        label="Maximum trades per day"
        unit="trades"
        value={prefs.maxTradesPerDay}
        disabled={saving}
        onSave={(value) => onPatch({ maxTradesPerDay: value })}
      />
      {prefs.maxTradesPerDay != null ? (
        <TradingRuleScopeField
          presentation={presentation}
          value={prefs.maxTradesPerDayScope}
          disabled={saving}
          onChange={(scope) => onPatch({ maxTradesPerDayScope: scope })}
        />
      ) : null}

      <NumberRule
        presentation={presentation}
        infoKey="maxContractsPerTrade"
        label="Maximum contracts per trade"
        unit="contracts"
        value={prefs.maxContractsPerTrade}
        disabled={saving}
        onSave={(value) => onPatch({ maxContractsPerTrade: value })}
      />
    </section>
  )
}

function RulesField({
  presentation,
  label,
  infoKey,
  children,
}: {
  presentation: TradingRulesPresentation
  label: string
  infoKey?: Parameters<typeof SettingsTradingRulesField>[0]["infoKey"]
  children: ReactNode
}) {
  if (presentation === "settings-v2") {
    return (
      <SettingsTradingRulesField label={label} description="" infoKey={infoKey}>
        {children}
      </SettingsTradingRulesField>
    )
  }
  return (
    <label className="block space-y-2">
      <span className="tt-settings-v2-label block">{label}</span>
      {children}
    </label>
  )
}

function PreferredSessionChips({
  prefs,
  saving,
  chrome,
  onPatch,
}: {
  prefs: TradingPreferenceGlobal
  saving: boolean
  chrome: ReturnType<typeof tradingRulesChrome>
  onPatch: (patch: Partial<TradingPreferenceGlobal>) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {TRADING_PREFERENCE_SESSIONS.map((session) => {
        const selected = prefs.preferredSessions.includes(session)
        return (
          <button
            key={session}
            type="button"
            disabled={saving}
            className={selected ? chrome.sessionChipSelected : chrome.sessionChipUnselected}
            onClick={() => {
              const next = selected
                ? prefs.preferredSessions.filter((item) => item !== session)
                : [...prefs.preferredSessions, session as TradingPreferenceSession]
              onPatch({ preferredSessions: next })
            }}
          >
            {session}
          </button>
        )
      })}
    </div>
  )
}

function InstrumentEditor({
  prefs,
  chrome,
  saving,
  instrumentDraft,
  onInstrumentDraftChange,
  onError,
  onPatch,
}: {
  prefs: TradingPreferenceGlobal
  chrome: ReturnType<typeof tradingRulesChrome>
  saving: boolean
  instrumentDraft: string
  onInstrumentDraftChange: (value: string) => void
  onError: (message: string | null) => void
  onPatch: (patch: Partial<TradingPreferenceGlobal>) => void
}) {
  return (
    <>
      <div className="flex gap-2">
        <input
          className={chrome.input}
          value={instrumentDraft}
          placeholder="Add a symbol"
          onChange={(event) => onInstrumentDraftChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return
            event.preventDefault()
            const symbol = instrumentDraft.trim().toUpperCase()
            if (!symbol) return
            if (!/^[A-Z0-9./-]{1,16}$/.test(symbol)) {
              onError("Use 1–16 letters, numbers, or . / - for a symbol.")
              return
            }
            if (prefs.primaryInstruments.includes(symbol)) {
              onInstrumentDraftChange("")
              return
            }
            onPatch({
              primaryInstruments: [...prefs.primaryInstruments, symbol].slice(0, 12),
            })
            onInstrumentDraftChange("")
          }}
        />
      </div>
      <div className="tt-settings-v2-instrument-chips">
        {prefs.primaryInstruments.map((symbol) => (
          <span key={symbol} className="tt-settings-v2-instrument-chip">
            <span className="tabular-nums">{symbol}</span>
            <button
              type="button"
              className="tt-settings-v2-instrument-chip__remove"
              disabled={saving}
              aria-label={`Remove ${symbol}`}
              onClick={() =>
                onPatch({
                  primaryInstruments: prefs.primaryInstruments.filter((item) => item !== symbol),
                })
              }
            >
              <X className="size-3.5" strokeWidth={2} aria-hidden />
            </button>
          </span>
        ))}
      </div>
    </>
  )
}

function WeekdayChips({
  prefs,
  saving,
  chrome,
  onPatch,
}: {
  prefs: TradingPreferenceGlobal
  saving: boolean
  chrome: ReturnType<typeof tradingRulesChrome>
  onPatch: (patch: Partial<TradingPreferenceGlobal>) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {TRADING_RULE_WEEKDAYS.map((day) => {
        const selected = prefs.allowedTradingDays.includes(day)
        return (
          <button
            key={day}
            type="button"
            className={chrome.buttonSecondary}
            disabled={saving}
            onClick={() => {
              const next = selected
                ? prefs.allowedTradingDays.filter((item) => item !== day)
                : [...prefs.allowedTradingDays, day as TradingRuleWeekday]
              onPatch({
                allowedTradingDays: TRADING_RULE_WEEKDAYS.filter((d) =>
                  next.includes(d)
                ) as TradingRuleWeekday[],
              })
            }}
          >
            {weekdayDisplayLabel(day)}
            {selected ? " · On" : ""}
          </button>
        )
      })}
    </div>
  )
}

function NumberRule({
  presentation,
  infoKey,
  label,
  unit,
  value,
  disabled,
  onSave,
}: {
  presentation: TradingRulesPresentation
  infoKey?: Parameters<typeof SettingsTradingRulesField>[0]["infoKey"]
  label: string
  unit: string
  value: number | null
  disabled: boolean
  onSave: (value: number | null) => void
}) {
  const chrome = tradingRulesChrome(presentation)
  const [draft, setDraft] = useState(value == null ? "" : String(value))
  useEffect(() => {
    setDraft(value == null ? "" : String(value))
  }, [value])
  const parse =
    unit === "contracts"
      ? (raw: string) => parseOptionalInteger(raw, 1, 10000)
      : (raw: string) => parseOptionalInteger(raw, 1, 100)

  return (
    <RulesField presentation={presentation} label={label} infoKey={infoKey}>
      <TradingRulesNumericControl
        presentation={presentation}
        unit={unit}
        value={draft}
        disabled={disabled}
        resetDisabled={disabled || value == null}
        resetLabel={`Reset ${label}`}
        onValueChange={setDraft}
        onBlur={() => {
          const parsed = parse(draft)
          if (parsed === "invalid") return
          if (parsed !== value) onSave(parsed)
        }}
        onReset={() => {
          setDraft("")
          onSave(null)
        }}
      />
    </RulesField>
  )
}