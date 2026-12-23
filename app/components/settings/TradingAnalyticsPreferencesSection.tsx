"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { createTradingRulesSaveGuard } from "@/lib/settings/tradingRulesSaveGuard"
import { supabase } from "@/lib/supabaseClient"
import {
  TRADING_STYLE_OPTIONS,
  TRADING_PREFERENCE_SESSIONS,
  emptyTradingPreferenceGlobal,
  formatMinuteLabel,
  minutesToTimeInput,
  parseOptionalInteger,
  parseOptionalNonNegative,
  parseOptionalPositive,
  timeInputToMinutes,
  type TradingPreferenceAccountOverride,
  type TradingPreferenceGlobal,
  type TradingPreferenceSession,
  type TradingStyleId,
} from "@/lib/analytics/tradingPreferences"
import {
  TRADING_RULE_WEEKDAYS,
  weekdayDisplayLabel,
  type TradingRuleWeekday,
} from "@/lib/analytics/tradingRuleScope"
import TradingRuleScopeField from "@/app/components/settings/TradingRuleScopeField"
import {
  fetchTradingPreferenceGlobal,
  fetchTradingPreferenceOverrides,
  saveTradingPreferenceGlobal,
  saveTradingPreferenceOverride,
} from "@/lib/analytics/tradingPreferencesStore"
import { recordTradingPreferenceDiscovery } from "@/lib/analytics/preferenceDiscovery"
import TradingRuleTemplatesField from "@/app/components/settings/TradingRuleTemplatesField"
import type { TradingRuleTemplateSuggestion } from "@/lib/analytics/tradingRuleTemplates"
import type { TradingRulesDraftApi } from "@/app/components/settings/tradingRulesDraft"
import SettingsTradingRulesField from "@/app/components/settings/SettingsTradingRulesField"
import TradingRulesNumericControl from "@/app/components/settings/TradingRulesNumericControl"
import { RotateCcw, X } from "lucide-react"
import TradingRulesCheckboxMultiSelect from "@/app/components/settings/TradingRulesCheckboxMultiSelect"
import type { TradingRulesFieldInfoKey } from "@/lib/analytics/tradingRulesFieldInfo"
import {
  tradingRulesChrome,
  type TradingRulesPresentation,
} from "@/lib/settings/tradingRulesSettingsChrome"
import SettingsV2Toggle from "@/app/components/settings/SettingsV2Toggle"
import Link from "next/link"
import { useUserProfile } from "@/lib/useUserProfile"
import { useProGate } from "@/lib/useProGate"
import { useTraxsProPreviewActive } from "@/lib/traxsProPreviewSession"
import {
  applyFreeTierTradingPreferenceDraft,
  freeTierTradingPreferencesDirty,
} from "@/lib/analytics/tradingRulesSettingsTier"
import { tradingRulesPreviewPreferenceContext } from "@/lib/analytics/tradingRulesAnalyticsPreviewSupport"
import TradingAnalyticsFreeTierRulesFields from "@/app/components/settings/TradingAnalyticsFreeTierRulesFields"
import TradingRulesPremiumSettingsLockedSection from "@/app/components/settings/TradingRulesPremiumSettingsLockedSection"
import TradingRulesRuleApplicationSection from "@/app/components/settings/TradingRulesRuleApplicationSection"
import TraxProPreviewBanner from "@/app/components/monetization/TraxProPreviewBanner"

type AccountOption = { id: string; name: string }

type Props = {
  userId: string | undefined
  onDraftApiChange?: (api: TradingRulesDraftApi | null) => void
  presentation?: TradingRulesPresentation
}

function TradingRulesRuleCluster({
  presentation,
  children,
}: {
  presentation: TradingRulesPresentation
  children: ReactNode
}) {
  const chrome = tradingRulesChrome(presentation)
  return <div className={chrome.ruleCluster}>{children}</div>
}

function TradingRulesSection({
  presentation,
  title,
  children,
  first,
}: {
  presentation: TradingRulesPresentation
  title: string
  children: ReactNode
  first?: boolean
}) {
  const chrome = tradingRulesChrome(presentation)
  if (presentation !== "settings-v2") {
    return (
      <section className={chrome.section}>
        <h3 className={chrome.sectionTitle}>{title}</h3>
        <div className={chrome.sectionFields}>{children}</div>
      </section>
    )
  }
  return (
    <section
      className={`${chrome.section}${first ? "" : ` ${chrome.panelSection}`}`}
    >
      <h3 className={chrome.sectionTitle}>{title}</h3>
      <div className={chrome.sectionFields}>{children}</div>
    </section>
  )
}

function LegacyField({
  label,
  description,
  children,
}: {
  label: string
  description: string
  children: ReactNode
}) {
  return (
    <label className="block space-y-2">
      <span className="tt-settings-v2-label block">{label}</span>
      <span className="tt-settings-v2-toggle-desc block">{description}</span>
      {children}
    </label>
  )
}

function RulesField({
  presentation,
  label,
  description,
  infoKey,
  spanFull,
  children,
}: {
  presentation: TradingRulesPresentation
  label: string
  description: string
  infoKey?: TradingRulesFieldInfoKey
  spanFull?: boolean
  children: ReactNode
}) {
  if (presentation === "settings-v2") {
    return (
      <SettingsTradingRulesField
        label={label}
        description={description}
        infoKey={infoKey}
        spanFull={spanFull}
      >
        {children}
      </SettingsTradingRulesField>
    )
  }
  return (
    <LegacyField label={label} description={description}>
      {children}
    </LegacyField>
  )
}

function emptyAccountOverride(
  userId: string,
  accountId: string
): TradingPreferenceAccountOverride {
  return {
    userId,
    accountId,
    overridesDailyLoss: false,
    dailyLossLimit: null,
    overridesDailyProfitTarget: false,
    dailyProfitTarget: null,
    overridesMaxDrawdownGoal: false,
    maxDrawdownGoal: null,
    updatedAt: null,
  }
}

export default function TradingAnalyticsPreferencesSection({
  userId,
  onDraftApiChange,
  presentation = "legacy",
}: Props) {
  const chrome = useMemo(() => tradingRulesChrome(presentation), [presentation])
  const [globalPrefs, setGlobalPrefs] = useState<TradingPreferenceGlobal | null>(null)
  const [savedGlobalPrefs, setSavedGlobalPrefs] = useState<TradingPreferenceGlobal | null>(null)
  const [overrides, setOverrides] = useState<TradingPreferenceAccountOverride[]>([])
  const [savedOverrides, setSavedOverrides] = useState<TradingPreferenceAccountOverride[]>([])
  const [accounts, setAccounts] = useState<AccountOption[]>([])
  const [accountId, setAccountId] = useState("")
  const [instrumentDraft, setInstrumentDraft] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveAcknowledgedAt, setSaveAcknowledgedAt] = useState<number | null>(null)
  const saveGuardRef = useRef(createTradingRulesSaveGuard())
  const { profile } = useUserProfile()
  const { restrictsPremiumFeatures } = useProGate(profile)
  const rulesPreviewActive = useTraxsProPreviewActive("tradingRules")
  const restrictsPremiumRulesEditing = restrictsPremiumFeatures && !rulesPreviewActive

  useEffect(() => {
    if (!userId || !rulesPreviewActive) return
    const sample = tradingRulesPreviewPreferenceContext(userId)
    if (!sample.global) return
    setGlobalPrefs(sample.global)
    setSavedGlobalPrefs(sample.global)
    setOverrides([])
    setSavedOverrides([])
    setLoading(false)
    setError(null)
  }, [rulesPreviewActive, userId])

  useEffect(() => {
    if (!userId || rulesPreviewActive) {
      if (!userId) setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    void (async () => {
      try {
        const [prefs, accountOverrides, accountRows] = await Promise.all([
          fetchTradingPreferenceGlobal(supabase, userId),
          fetchTradingPreferenceOverrides(supabase, userId),
          supabase
            .from("accounts")
            .select("id, name")
            .eq("user_id", userId)
            .order("name"),
        ])
        if (cancelled) return
        if (accountRows.error) throw accountRows.error
        setGlobalPrefs(prefs)
        setSavedGlobalPrefs(prefs)
        setOverrides(accountOverrides)
        setSavedOverrides(accountOverrides)
        const nextAccounts = (accountRows.data ?? []).map((row) => ({
          id: row.id,
          name: row.name,
        }))
        setAccounts(nextAccounts)
        setAccountId((current) => current || nextAccounts[0]?.id || "")
      } catch (cause) {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : "Could not load preferences.")
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [userId, rulesPreviewActive])

  const selectedOverride =
    overrides.find((row) => row.accountId === accountId) ??
    (userId && accountId ? emptyAccountOverride(userId, accountId) : null)

  const hasUnsavedChanges = useMemo(() => {
    if (!savedGlobalPrefs || !globalPrefs) return false
    if (rulesPreviewActive) return false
    if (restrictsPremiumRulesEditing) {
      if (freeTierTradingPreferencesDirty(savedGlobalPrefs, globalPrefs)) return true
    } else if (JSON.stringify(savedGlobalPrefs) !== JSON.stringify(globalPrefs)) {
      return true
    }
    if (restrictsPremiumRulesEditing) return false
    const accountIds = new Set([
      ...savedOverrides.map((row) => row.accountId),
      ...overrides.map((row) => row.accountId),
    ])
    for (const id of accountIds) {
      if (!userId) continue
      const draft =
        overrides.find((row) => row.accountId === id) ?? emptyAccountOverride(userId, id)
      const saved =
        savedOverrides.find((row) => row.accountId === id) ?? emptyAccountOverride(userId, id)
      if (JSON.stringify(draft) !== JSON.stringify(saved)) return true
    }
    return false
  }, [
    globalPrefs,
    overrides,
    restrictsPremiumRulesEditing,
    rulesPreviewActive,
    savedGlobalPrefs,
    savedOverrides,
    userId,
  ])

  useEffect(() => {
    if (!hasUnsavedChanges) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => window.removeEventListener("beforeunload", onBeforeUnload)
  }, [hasUnsavedChanges])

  useEffect(() => {
    if (!saveAcknowledgedAt) return
    const timer = window.setTimeout(() => setSaveAcknowledgedAt(null), 4000)
    return () => window.clearTimeout(timer)
  }, [saveAcknowledgedAt])

  const allowedFreePatchKeys = useMemo(
    () =>
      new Set<keyof TradingPreferenceGlobal>([
        "preferredSessions",
        "primaryInstruments",
        "allowedTradingDays",
        "maxTradesPerDay",
        "maxTradesPerDayScope",
        "maxContractsPerTrade",
      ]),
    []
  )

  function updateGlobal(patch: Partial<TradingPreferenceGlobal>) {
    if (rulesPreviewActive) return
    let nextPatch = patch
    if (restrictsPremiumRulesEditing) {
      const entries = Object.entries(patch).filter(([key]) =>
        allowedFreePatchKeys.has(key as keyof TradingPreferenceGlobal)
      )
      if (entries.length === 0) return
      nextPatch = Object.fromEntries(entries) as Partial<TradingPreferenceGlobal>
    }
    setGlobalPrefs((current) => {
      const base = current ?? emptyTradingPreferenceGlobal(userId ?? "")
      return { ...base, ...nextPatch }
    })
  }

  const updateDraftOverride = useCallback(
    (next: TradingPreferenceAccountOverride) => {
      if (!userId) return
      setOverrides((current) => {
        const rest = current.filter((row) => row.accountId !== next.accountId)
        return [...rest, { ...next, userId }]
      })
    },
    [userId]
  )

  const saveAll = useCallback(async (): Promise<boolean> => {
    if (!userId || !globalPrefs) return true
    if (!hasUnsavedChanges) return true
    const saveToken = saveGuardRef.current.begin()
    if (rulesPreviewActive) return true
    const snapshotGlobal = globalPrefs
    const snapshotOverrides = restrictsPremiumRulesEditing ? savedOverrides : overrides
    setSaving(true)
    setError(null)
    try {
      const persistedGlobal = await saveTradingPreferenceGlobal(supabase, snapshotGlobal, {
        preservePremiumFrom:
          restrictsPremiumRulesEditing && savedGlobalPrefs
            ? savedGlobalPrefs
            : undefined,
      })
      if (!saveGuardRef.current.isCurrent(saveToken)) return false

      let nextSaved = [...savedOverrides]
      for (const row of snapshotOverrides) {
        const baseline =
          savedOverrides.find((item) => item.accountId === row.accountId) ??
          emptyAccountOverride(userId, row.accountId)
        if (JSON.stringify(baseline) === JSON.stringify(row)) continue
        const persisted = await saveTradingPreferenceOverride(supabase, row)
        if (!saveGuardRef.current.isCurrent(saveToken)) return false
        nextSaved = nextSaved.filter((item) => item.accountId !== persisted.accountId)
        nextSaved.push(persisted)
      }
      if (!saveGuardRef.current.isCurrent(saveToken)) return false
      setGlobalPrefs(persistedGlobal)
      setSavedGlobalPrefs(persistedGlobal)
      setOverrides(nextSaved)
      setSavedOverrides(nextSaved)
      void recordTradingPreferenceDiscovery(supabase, userId, "completed").catch(() => undefined)
      setSaveAcknowledgedAt(Date.now())
      return true
    } catch (cause) {
      if (saveGuardRef.current.isCurrent(saveToken)) {
        setError(cause instanceof Error ? cause.message : "Could not save preferences.")
      }
      return false
    } finally {
      if (saveGuardRef.current.isCurrent(saveToken)) {
        setSaving(false)
      }
    }
  }, [
    globalPrefs,
    hasUnsavedChanges,
    overrides,
    restrictsPremiumRulesEditing,
    rulesPreviewActive,
    savedGlobalPrefs,
    savedOverrides,
    userId,
  ])

  const discardChanges = useCallback(() => {
    if (savedGlobalPrefs) setGlobalPrefs(savedGlobalPrefs)
    setOverrides(savedOverrides)
    setError(null)
    setSaveAcknowledgedAt(null)
  }, [savedGlobalPrefs, savedOverrides])

  useEffect(() => {
    if (!userId || loading || !globalPrefs) {
      onDraftApiChange?.(null)
      return
    }
    onDraftApiChange?.({
      hasUnsavedChanges,
      saveAll,
      discardChanges,
    })
    return () => onDraftApiChange?.(null)
  }, [
    discardChanges,
    globalPrefs,
    hasUnsavedChanges,
    loading,
    onDraftApiChange,
    saveAll,
    userId,
  ])

  if (!userId) return null
  if (loading || !globalPrefs) {
    return <p className={chrome.loading}>Loading preferences…</p>
  }

  const prefs = globalPrefs

  const showSaveAcknowledgement =
    saveAcknowledgedAt != null && !hasUnsavedChanges && !rulesPreviewActive

  function renderSaveControls(position: "top" | "bottom") {
    const previewNote = rulesPreviewActive
      ? "Sample rules only — exit preview to edit your journal."
      : null

    if (presentation === "settings-v2") {
      return (
        <div
          className={`tt-settings-v2-trading-rules-save-row${position === "top" ? " tt-settings-v2-trading-rules-save-row--top" : ""}`}
          data-testid={
            position === "top"
              ? "settings.tradingRules.saveToolbarTop"
              : "settings.tradingRules.saveToolbarBottom"
          }
        >
          <div className="tt-settings-v2-trading-rules-save-status min-w-0">
            {previewNote ? (
              <p className={chrome.saveBarMessage}>{previewNote}</p>
            ) : hasUnsavedChanges ? (
              <p className="tt-settings-v2-trading-rules-unsaved" role="status">
                Unsaved changes
              </p>
            ) : showSaveAcknowledgement ? (
              <p className="tt-settings-v2-trading-rules-saved" role="status">
                Changes saved
              </p>
            ) : null}
          </div>
          <div className={chrome.saveFooterActions}>
            <button
              type="button"
              className={chrome.buttonSecondary}
              disabled={!hasUnsavedChanges || saving || rulesPreviewActive}
              onClick={() => discardChanges()}
            >
              Discard
            </button>
            <button
              type="button"
              className={chrome.buttonPrimary}
              disabled={!hasUnsavedChanges || saving || rulesPreviewActive}
              onClick={() => void saveAll()}
            >
              {saving ? "Saving…" : "Save changes"}
            </button>
          </div>
        </div>
      )
    }

    const legacyMessage = rulesPreviewActive
      ? previewNote
      : hasUnsavedChanges
        ? "Unsaved changes"
        : showSaveAcknowledgement
          ? "Changes saved"
          : null

    return (
      <div className={chrome.saveBar}>
        {legacyMessage ? <p className={chrome.saveBarMessage}>{legacyMessage}</p> : <span />}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={chrome.buttonSecondary}
            disabled={!hasUnsavedChanges || saving || rulesPreviewActive}
            onClick={() => discardChanges()}
          >
            Discard
          </button>
          <button
            type="button"
            className={chrome.buttonPrimary}
            disabled={!hasUnsavedChanges || saving || rulesPreviewActive}
            onClick={() => void saveAll()}
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    )
  }

  const saveFooter = presentation === "settings-v2" ? renderSaveControls("bottom") : renderSaveControls("bottom")
  const saveToolbarTop =
    presentation === "settings-v2" ? renderSaveControls("top") : null
  const saveBar = presentation === "settings-v2" ? null : renderSaveControls("top")

  const FormShell = presentation === "settings-v2" ? "article" : "div"
  const formShellClass =
    presentation === "settings-v2" ? chrome.outerShell : chrome.stack

  if (restrictsPremiumRulesEditing) {
    return (
      <FormShell
        className={formShellClass}
        data-testid={
          presentation === "settings-v2" ? "settings.trading-rules.panel" : undefined
        }
      >
        {rulesPreviewActive ? (
          <TraxProPreviewBanner feature="premium_analytics" />
        ) : null}
        {error ? <p className={chrome.error}>{error}</p> : null}
        <Link
          href="/scorecard"
          className="tt-settings-v2-link-action text-sm font-semibold"
        >
          View Trading Rules Analytics →
        </Link>
        {saveToolbarTop}
        {saveBar}
        <TradingAnalyticsFreeTierRulesFields
          prefs={prefs}
          presentation={presentation}
          saving={saving || rulesPreviewActive}
          instrumentDraft={instrumentDraft}
          onInstrumentDraftChange={setInstrumentDraft}
          onError={setError}
          onPatch={updateGlobal}
        />
        {!rulesPreviewActive ? <TradingRulesPremiumSettingsLockedSection /> : null}
        <TradingRulesRuleApplicationSection
          presentation={presentation}
          prefs={prefs}
          saving={saving}
          disabled={rulesPreviewActive}
          premiumLocked
          embedded={presentation === "settings-v2"}
          onChange={() => undefined}
        />
        {saveFooter}
      </FormShell>
    )
  }

  return (
    <FormShell
      className={formShellClass}
      data-testid={
        presentation === "settings-v2" ? "settings.trading-rules" : undefined
      }
    >
      {rulesPreviewActive ? (
        <TraxProPreviewBanner feature="premium_analytics" />
      ) : null}
      {error ? <p className={chrome.error}>{error}</p> : null}

      {saveToolbarTop}
      {saveBar}

      <TradingRulesSection presentation={presentation} title="Rule templates" first>
        <div
          className={
            presentation === "settings-v2"
              ? "tt-settings-v2-trading-rules-top-split"
              : "space-y-4"
          }
        >
          <TradingRuleTemplatesField
            current={prefs}
            disabled={saving || rulesPreviewActive}
            presentation={presentation}
            onApply={(patch: TradingRuleTemplateSuggestion) => {
              if (rulesPreviewActive) return
              updateGlobal(patch)
            }}
          />
          <TradingRulesRuleApplicationSection
            presentation={presentation}
            prefs={prefs}
            saving={saving}
            disabled={rulesPreviewActive}
            embedded={presentation === "settings-v2"}
            onChange={(next) => updateGlobal({ applyRulesToPastTrades: next })}
          />
        </div>
      </TradingRulesSection>

      <TradingRulesSection presentation={presentation} title="Trading preferences">
        <RulesField
          presentation={presentation}
          label="Trading style"
          description="How you usually trade. Leave this unset if you do not want a style on file."
          infoKey="tradingStyle"
          spanFull
        >
          <div className="tt-settings-v2-trading-style-grid">
            {TRADING_STYLE_OPTIONS.map((option) => {
              const selected = prefs.tradingStyle === option.id
              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={saving}
                  aria-pressed={selected}
                  className={
                    selected
                      ? "tt-settings-v2-trading-style-card is-selected"
                      : "tt-settings-v2-trading-style-card"
                  }
                  onClick={() => {
                    const next: TradingStyleId | null = selected ? null : option.id
                    updateGlobal({ tradingStyle: next })
                  }}
                >
                  <span className="tt-settings-v2-trading-style-card__title">{option.label}</span>
                  <span className="tt-settings-v2-trading-style-card__desc">{option.description}</span>
                </button>
              )
            })}
          </div>
        </RulesField>

        <div
          className={
            presentation === "settings-v2"
              ? "tt-settings-v2-trading-rules-pair-grid"
              : undefined
          }
        >
          <RulesField
            presentation={presentation}
            label="Preferred trading sessions"
            description="Sessions you plan to trade. None selected means this rule stays off."
            infoKey="preferredSessions"
            spanFull={presentation !== "settings-v2"}
          >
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
                testId="settings.tradingRules.sessions"
                onChange={(next) => {
                  const ordered = TRADING_PREFERENCE_SESSIONS.filter((session) =>
                    next.includes(session)
                  ) as TradingPreferenceSession[]
                  updateGlobal({ preferredSessions: ordered })
                }}
              />
            ) : (
              <div className="flex flex-wrap gap-2">
                {TRADING_PREFERENCE_SESSIONS.map((session) => {
                  const selected = prefs.preferredSessions.includes(session)
                  return (
                    <button
                      key={session}
                      type="button"
                      disabled={saving}
                      className={
                        selected
                          ? chrome.sessionChipSelected
                          : chrome.sessionChipUnselected
                      }
                      onClick={() => {
                        const next = selected
                          ? prefs.preferredSessions.filter((item) => item !== session)
                          : [...prefs.preferredSessions, session as TradingPreferenceSession]
                        updateGlobal({ preferredSessions: next })
                      }}
                    >
                      {session}
                    </button>
                  )
                })}
              </div>
            )}
          </RulesField>

          <RulesField
            presentation={presentation}
            label="Primary trading instruments"
            description="Symbols you want analytics to recognize, such as ES or NQ. Leave this empty to skip it."
            infoKey="primaryInstruments"
            spanFull={presentation !== "settings-v2"}
          >
            <TradingRulesInstrumentEditor
              chrome={chrome}
              prefs={prefs}
              saving={saving}
              instrumentDraft={instrumentDraft}
              onInstrumentDraftChange={setInstrumentDraft}
              onError={setError}
              onPatch={updateGlobal}
            />
          </RulesField>
        </div>
      </TradingRulesSection>

      <TradingRulesSection presentation={presentation} title="Risk management">
        <div className={chrome.numGrid}>
        <NumberRule
          presentation={presentation}
          infoKey="targetRr"
          label="Target R:R"
          description="Your planned reward multiple. Example: 2 means 2R. Leave blank to leave target R off."
          unit="R"
          value={prefs.targetRr}
          disabled={saving}
          parse={(raw) => parseOptionalPositive(raw)}
          invalid="Enter a target above 0, or leave it blank."
          onSave={(value) => updateGlobal({ targetRr: value })}
        />
        <NumberRule
          presentation={presentation}
          infoKey="maxRiskPerTrade"
          label="Maximum risk per trade"
          description="Dollar risk at entry when your journal records it on a trade. TradeTraxs does not infer this from P&L."
          unit="USD"
          value={prefs.maxRiskPerTrade}
          disabled={saving}
          parse={(raw) => parseOptionalPositive(raw)}
          invalid="Enter a dollar amount above 0, or leave it blank."
          onSave={(value) => updateGlobal({ maxRiskPerTrade: value })}
        />
        <NumberRule
          presentation={presentation}
          infoKey="minAcceptableRr"
          label="Minimum acceptable R:R"
          description="Your floor for the planned (target) R:R saved on a trade — not realized or max R."
          unit="R"
          value={prefs.minAcceptableRr}
          disabled={saving}
          parse={(raw) => parseOptionalPositive(raw)}
          invalid="Enter a minimum R above 0, or leave it blank."
          onSave={(value) => updateGlobal({ minAcceptableRr: value })}
        />
        <NumberRule
          presentation={presentation}
          infoKey="maxContractsPerTrade"
          label="Maximum contracts per trade"
          description="Uses the contract size saved on each trade. Leave blank to leave this off."
          unit="contracts"
          value={prefs.maxContractsPerTrade}
          disabled={saving}
          parse={(raw) => parseOptionalInteger(raw, 1, 10000)}
          invalid="Enter a whole number from 1 to 10,000, or leave it blank."
          onSave={(value) => updateGlobal({ maxContractsPerTrade: value })}
        />
        </div>
        <div className={chrome.pairGrid}>
          <TradingRulesRuleCluster presentation={presentation}>
            <NumberRule
              presentation={presentation}
              infoKey="dailyLossLimit"
              label="Daily loss limit"
              description="The loss amount that counts as your daily limit. Stored as a positive dollar amount."
              unit="USD"
              value={prefs.dailyLossLimit}
              disabled={saving}
              parse={(raw) => parseOptionalPositive(raw)}
              invalid="Enter a dollar amount above 0, or leave it blank."
              onSave={(value) => updateGlobal({ dailyLossLimit: value })}
            />
            {prefs.dailyLossLimit != null ? (
              <TradingRuleScopeField
                presentation={presentation}
                value={prefs.dailyLossLimitScope}
                disabled={saving}
                onChange={(scope) => updateGlobal({ dailyLossLimitScope: scope })}
              />
            ) : null}
          </TradingRulesRuleCluster>
          <TradingRulesRuleCluster presentation={presentation}>
            <NumberRule
              presentation={presentation}
              infoKey="dailyProfitTarget"
              label="Daily profit target"
              description="A dollar goal for the day. Leave blank to leave the target off."
              unit="USD"
              value={prefs.dailyProfitTarget}
              disabled={saving}
              parse={(raw) => parseOptionalPositive(raw)}
              invalid="Enter a dollar amount above 0, or leave it blank."
              onSave={(value) =>
                updateGlobal({
                  dailyProfitTarget: value,
                  stopAfterDailyProfitTarget:
                    value == null ? false : prefs.stopAfterDailyProfitTarget,
                })
              }
            />
            {prefs.dailyProfitTarget != null ? (
              <>
                <TradingRuleScopeField
                  presentation={presentation}
                  value={prefs.dailyProfitRulesScope}
                  disabled={saving}
                  onChange={(scope) => updateGlobal({ dailyProfitRulesScope: scope })}
                />
                {presentation === "settings-v2" ? (
                  <SettingsTradingRulesField
                    label="Stop after daily profit target"
                    description="Flags trades entered after the day's profit tally reaches your target."
                    infoKey="stopAfterDailyProfitTarget"
                    nested
                  >
                    <div className="tt-settings-v2-trading-rules-switch-wrap">
                      <SettingsV2Toggle
                        label="Stop after daily profit target"
                        checked={prefs.stopAfterDailyProfitTarget}
                        disabled={saving}
                        compact
                        hideLabel
                        onChange={(next) =>
                          updateGlobal({ stopAfterDailyProfitTarget: next })
                        }
                      />
                    </div>
                  </SettingsTradingRulesField>
                ) : (
                  <RulesField
                    presentation={presentation}
                    label="Stop trading after daily profit target"
                    description="Flags trades entered after the day's profit tally reaches your target (not the trade that crosses it)."
                    infoKey="stopAfterDailyProfitTarget"
                  >
                    <label className={chrome.checkboxRow}>
                      <input
                        type="checkbox"
                        disabled={saving}
                        checked={prefs.stopAfterDailyProfitTarget}
                        onChange={(event) =>
                          updateGlobal({ stopAfterDailyProfitTarget: event.target.checked })
                        }
                      />
                      Enable stop-after-target rule
                    </label>
                  </RulesField>
                )}
              </>
            ) : null}
          </TradingRulesRuleCluster>
        </div>
        <div className={`${chrome.numGrid} tt-settings-v2-trading-rules-num-grid--tight-top`}>
          <TradingRulesRuleCluster presentation={presentation}>
            <NumberRule
              presentation={presentation}
              infoKey="maxWeeklyLoss"
              label="Maximum weekly loss"
              description="Weekly loss total in Eastern time, evaluated in trade order. Leave blank to leave this off."
              unit="USD"
              value={prefs.maxWeeklyLoss}
              disabled={saving}
              parse={(raw) => parseOptionalPositive(raw)}
              invalid="Enter a dollar amount above 0, or leave it blank."
              onSave={(value) => updateGlobal({ maxWeeklyLoss: value })}
            />
            {prefs.maxWeeklyLoss != null ? (
              <TradingRuleScopeField
                presentation={presentation}
                value={prefs.maxWeeklyLossScope}
                disabled={saving}
                onChange={(scope) => updateGlobal({ maxWeeklyLossScope: scope })}
              />
            ) : null}
          </TradingRulesRuleCluster>
          <TradingRulesRuleCluster presentation={presentation}>
            <NumberRule
              presentation={presentation}
              infoKey="maxDrawdownGoal"
              label="Maximum drawdown goal"
              description="Your personal drawdown goal in dollars. This is separate from a prop account’s max loss."
              unit="USD"
              value={prefs.maxDrawdownGoal}
              disabled={saving}
              parse={(raw) => parseOptionalPositive(raw)}
              invalid="Enter a dollar amount above 0, or leave it blank."
              onSave={(value) => updateGlobal({ maxDrawdownGoal: value })}
            />
          </TradingRulesRuleCluster>
        </div>
      </TradingRulesSection>

      <TradingRulesSection presentation={presentation} title="Trading discipline">
        <div className={chrome.numGrid}>
        <TradingRulesRuleCluster presentation={presentation}>
          <NumberRule
            presentation={presentation}
            infoKey="maxTradesPerDay"
            label="Maximum trades per day"
            description="The daily count you want treated as your cap. Leave blank to leave this off."
            unit="trades"
            value={prefs.maxTradesPerDay}
            disabled={saving}
            parse={(raw) => parseOptionalInteger(raw, 1, 100)}
            invalid="Enter a whole number from 1 to 100, or leave it blank."
            onSave={(value) => updateGlobal({ maxTradesPerDay: value })}
          />
          {prefs.maxTradesPerDay != null ? (
            <TradingRuleScopeField
              presentation={presentation}
              value={prefs.maxTradesPerDayScope}
              disabled={saving}
              onChange={(scope) => updateGlobal({ maxTradesPerDayScope: scope })}
            />
          ) : null}
        </TradingRulesRuleCluster>
        <NumberRule
          presentation={presentation}
          infoKey="consecutiveLossPause"
          label="Consecutive losses before a break"
          description="How many losses in a row you want flagged before a pause. Leave blank to leave this off."
          unit="losses"
          value={prefs.consecutiveLossPause}
          disabled={saving}
          parse={(raw) => parseOptionalInteger(raw, 1, 50)}
          invalid="Enter a whole number from 1 to 50, or leave it blank."
          onSave={(value) => updateGlobal({ consecutiveLossPause: value })}
        />
        <RulesField
          presentation={presentation}
          label="Allowed trading days"
          description="Eastern entry-day weekdays. None selected means this rule is off."
          infoKey="allowedTradingDays"
          spanFull
        >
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
              testId="settings.tradingRules.weekdays"
              onChange={(next) => {
                const ordered = TRADING_RULE_WEEKDAYS.filter((day) =>
                  next.includes(day)
                ) as TradingRuleWeekday[]
                updateGlobal({ allowedTradingDays: ordered })
              }}
            />
          ) : (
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
                      updateGlobal({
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
          )}
        </RulesField>
        <NumberRule
          presentation={presentation}
          infoKey="breakevenTolerance"
          label="Breakeven tolerance"
          description="Dollar distance from zero that still counts as breakeven. Blank keeps exact $0."
          unit="USD"
          value={prefs.breakevenTolerance}
          disabled={saving}
          parse={(raw) => parseOptionalNonNegative(raw)}
          invalid="Enter 0 or a dollar amount, or leave it blank for exact $0."
          onSave={(value) => updateGlobal({ breakevenTolerance: value })}
        />
        <NumberRule
          presentation={presentation}
          infoKey="waitAfterLossMinutes"
          label="Waiting time after a loss"
          description="Minutes you want to wait after a losing trade. Leave blank to leave this off."
          unit="minutes"
          value={prefs.waitAfterLossMinutes}
          disabled={saving}
          parse={(raw) => parseOptionalInteger(raw, 0, 1440)}
          invalid="Enter whole minutes from 0 to 1440, or leave it blank."
          onSave={(value) => updateGlobal({ waitAfterLossMinutes: value })}
        />
        </div>
        <RulesField
          presentation={presentation}
          label="Planned trading hours"
          description={
            prefs.plannedStartMinute != null && prefs.plannedEndMinute != null
              ? `Eastern time. Current window: ${formatMinuteLabel(prefs.plannedStartMinute)} to ${formatMinuteLabel(prefs.plannedEndMinute)}. The window can cross midnight.`
              : "Eastern time. Set both a start and an end, or leave both blank. The window can cross midnight."
          }
          infoKey="plannedStart"
          spanFull
        >
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="time"
              className={chrome.input}
              style={{ maxWidth: 160 }}
              value={minutesToTimeInput(prefs.plannedStartMinute)}
              onChange={(event) => {
                const start = timeInputToMinutes(event.target.value)
                if (start === "invalid") return
                const end = prefs.plannedEndMinute
                if (start != null && end != null && start === end) {
                  setError("Start and end need to be different times.")
                  return
                }
                if ((start == null) !== (end == null) && event.target.value && end == null) {
                  updateGlobal({ plannedStartMinute: start })
                  return
                }
                updateGlobal({
                  plannedStartMinute: start,
                  plannedEndMinute: start == null ? null : end,
                })
              }}
            />
            <span className={chrome.saveBarMessage}>to</span>
            <input
              type="time"
              className={chrome.input}
              style={{ maxWidth: 160 }}
              value={minutesToTimeInput(prefs.plannedEndMinute)}
              onChange={(event) => {
                const end = timeInputToMinutes(event.target.value)
                if (end === "invalid") return
                const start = prefs.plannedStartMinute
                if (start != null && end != null && start === end) {
                  setError("Start and end need to be different times.")
                  return
                }
                updateGlobal({
                  plannedStartMinute: end == null ? null : start,
                  plannedEndMinute: end,
                })
              }}
            />
            {presentation === "settings-v2" ? (
              <button
                type="button"
                className="tt-settings-v2-icon-btn"
                disabled={
                  saving ||
                  (prefs.plannedStartMinute == null && prefs.plannedEndMinute == null)
                }
                title="Reset planned hours"
                aria-label="Reset planned hours"
                onClick={() =>
                  updateGlobal({ plannedStartMinute: null, plannedEndMinute: null })
                }
              >
                <RotateCcw className="size-4" strokeWidth={2} aria-hidden />
              </button>
            ) : (
              <button
                type="button"
                className={chrome.buttonSecondary}
                disabled={
                  saving ||
                  (prefs.plannedStartMinute == null && prefs.plannedEndMinute == null)
                }
                onClick={() =>
                  updateGlobal({ plannedStartMinute: null, plannedEndMinute: null })
                }
              >
                Reset
              </button>
            )}
          </div>
        </RulesField>
      </TradingRulesSection>

      <TradingRulesSection presentation={presentation} title="Account-specific rules">
        {accounts.length === 0 || !selectedOverride ? (
          <p className={chrome.loading}>Add a trading account to set an account limit.</p>
        ) : (
          <>
            <RulesField
              presentation={presentation}
              label="Account"
              description="Pick which account gets custom dollar limits. Overrides apply only to that account."
              infoKey="accountPicker"
              spanFull
            >
              <select
                className={chrome.input}
                value={accountId}
                onChange={(event) => setAccountId(event.target.value)}
              >
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </select>
            </RulesField>
            <div className={presentation === "settings-v2" ? chrome.numGrid : undefined}>
            <OverrideRule
              presentation={presentation}
              infoKey="accountDailyLossLimit"
              label="Daily loss limit"
              unit="USD"
              enabled={selectedOverride.overridesDailyLoss}
              value={selectedOverride.dailyLossLimit}
              disabled={saving}
              onDraftChange={(enabled, value) =>
                updateDraftOverride({
                  ...selectedOverride,
                  overridesDailyLoss: enabled,
                  dailyLossLimit: enabled ? value : null,
                })
              }
            />
            <OverrideRule
              presentation={presentation}
              infoKey="accountDailyProfitTarget"
              label="Daily profit target"
              unit="USD"
              enabled={selectedOverride.overridesDailyProfitTarget}
              value={selectedOverride.dailyProfitTarget}
              disabled={saving}
              onDraftChange={(enabled, value) =>
                updateDraftOverride({
                  ...selectedOverride,
                  overridesDailyProfitTarget: enabled,
                  dailyProfitTarget: enabled ? value : null,
                })
              }
            />
            <OverrideRule
              presentation={presentation}
              infoKey="accountMaxDrawdownGoal"
              label="Maximum drawdown goal"
              unit="USD"
              enabled={selectedOverride.overridesMaxDrawdownGoal}
              value={selectedOverride.maxDrawdownGoal}
              disabled={saving}
              onDraftChange={(enabled, value) =>
                updateDraftOverride({
                  ...selectedOverride,
                  overridesMaxDrawdownGoal: enabled,
                  maxDrawdownGoal: enabled ? value : null,
                })
              }
            />
            </div>
          </>
        )}
      </TradingRulesSection>

      {saveFooter}
    </FormShell>
  )
}

function TradingRulesInstrumentEditor({
  chrome,
  prefs,
  saving,
  instrumentDraft,
  onInstrumentDraftChange,
  onError,
  onPatch,
}: {
  chrome: ReturnType<typeof tradingRulesChrome>
  prefs: TradingPreferenceGlobal
  saving: boolean
  instrumentDraft: string
  onInstrumentDraftChange: (value: string) => void
  onError: (message: string | null) => void
  onPatch: (patch: Partial<TradingPreferenceGlobal>) => void
}) {
  function addSymbol() {
    const symbol = instrumentDraft.trim().toUpperCase()
    if (!symbol) return
    if (!/^[A-Z0-9./-]{1,16}$/.test(symbol)) {
      onError("Use 1–16 letters, numbers, or . / - for a symbol.")
      return
    }
    onPatch({
      primaryInstruments: [...new Set([...prefs.primaryInstruments, symbol])].slice(0, 12),
    })
    onInstrumentDraftChange("")
  }

  return (
    <>
      <div className="flex gap-2">
        <input
          className={chrome.input}
          value={instrumentDraft}
          placeholder="Add a symbol"
          disabled={saving}
          onChange={(event) => onInstrumentDraftChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return
            event.preventDefault()
            addSymbol()
          }}
        />
        <button
          type="button"
          className={chrome.buttonSecondary}
          disabled={saving || !instrumentDraft.trim()}
          onClick={() => addSymbol()}
        >
          Add
        </button>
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

function NumberRule({
  presentation,
  infoKey,
  label,
  description,
  unit,
  value,
  disabled,
  parse,
  invalid,
  onSave,
}: {
  presentation: TradingRulesPresentation
  infoKey?: TradingRulesFieldInfoKey
  label: string
  description: string
  unit: string
  value: number | null
  disabled: boolean
  parse: (raw: string) => number | null | "invalid"
  invalid: string
  onSave: (value: number | null) => void
}) {
  const chrome = tradingRulesChrome(presentation)
  const [draft, setDraft] = useState(value == null ? "" : String(value))
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    setDraft(value == null ? "" : String(value))
  }, [value])

  const resetLabel = `Reset ${label}`

  return (
    <RulesField
      presentation={presentation}
      label={label}
      description={description}
      infoKey={infoKey}
    >
      <TradingRulesNumericControl
        presentation={presentation}
        unit={unit}
        value={draft}
        disabled={disabled}
        resetDisabled={disabled || value == null}
        resetLabel={resetLabel}
        error={localError}
        onValueChange={setDraft}
        onBlur={() => {
          const parsed = parse(draft)
          if (parsed === "invalid") {
            if (draft.trim() !== "") setLocalError(invalid)
            return
          }
          setLocalError(null)
          if (parsed !== value) onSave(parsed)
        }}
        onReset={() => {
          setDraft("")
          setLocalError(null)
          onSave(null)
        }}
      />
    </RulesField>
  )
}

function OverrideRule({
  presentation,
  infoKey,
  label,
  unit,
  enabled,
  value,
  disabled,
  onDraftChange,
}: {
  presentation: TradingRulesPresentation
  infoKey?: TradingRulesFieldInfoKey
  label: string
  unit: string
  enabled: boolean
  value: number | null
  disabled: boolean
  onDraftChange: (enabled: boolean, value: number | null) => void
}) {
  const chrome = tradingRulesChrome(presentation)
  const [draft, setDraft] = useState(value == null ? "" : String(value))
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    setDraft(value == null ? "" : String(value))
  }, [value])

  return (
    <RulesField
      presentation={presentation}
      label={label}
      description={
        enabled
          ? value == null
            ? "Custom rule is on with no amount, so this limit is off for the account."
            : `Custom amount in ${unit}. Reset returns to the global limit.`
          : "Using the global limit."
      }
      infoKey={infoKey}
    >
      <TradingRulesNumericControl
        presentation={presentation}
        unit={unit}
        value={draft}
        disabled={disabled}
        resetDisabled={disabled || !enabled}
        resetLabel={`Reset ${label} to global limit`}
        error={localError}
        onValueChange={setDraft}
        onBlur={() => {
          const parsed = parseOptionalPositive(draft)
          if (parsed === "invalid") {
            if (draft.trim() !== "") setLocalError("Enter a dollar amount above 0.")
            return
          }
          setLocalError(null)
          const nextEnabled = parsed != null
          if (nextEnabled !== enabled || parsed !== value) {
            onDraftChange(nextEnabled, parsed)
          }
        }}
        onReset={() => {
          setDraft("")
          setLocalError(null)
          onDraftChange(false, null)
        }}
      />
      <div className="tt-settings-v2-trading-rules-override-apply">
        <button
          type="button"
          className={chrome.buttonSecondary}
          disabled={disabled}
          onClick={() => {
            const parsed = parseOptionalPositive(draft)
            if (parsed === "invalid") {
              setLocalError("Enter a dollar amount above 0.")
              return
            }
            setLocalError(null)
            onDraftChange(parsed != null, parsed)
          }}
        >
          Use custom amount
        </button>
      </div>
    </RulesField>
  )
}
