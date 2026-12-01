# IMP-16F — Settings Web V2 Trading Rules

**Status:** Implemented — **awaiting product owner visual and functional review** before IMP-16G  
**Date:** 2025-12-01  
**Scope:** Trading Rules (`/settings#trading-analytics`, legacy `#rules`) presentation under `[data-tt-settings-v2]`. **No** persistence, compliance formulas, scorecard weighting, schemas, or navigation contract changes.

**Prerequisites:** [63-imp-16a](./63-imp-16a-settings-web-v2-preflight-report.md) · [64-imp-16b](./64-imp-16b-settings-web-v2-workspace-report.md) · [65-imp-16c](./65-imp-16c-settings-web-v2-account-privacy-report.md) · [66-imp-16d](./66-imp-16d-settings-web-v2-trading-accounts-report.md) · [67-imp-16e](./67-imp-16e-settings-web-v2-broker-integrations-report.md)

---

## 1. Executive summary

Delivered **Settings V2 Trading Rules** while preserving all existing draft/save, override, validation, and unsaved-navigation behavior:

- **`SettingsTradingRulesWorkspace`** — section header + wide form stack; `data-testid="settings.trading-rules"`.
- **`tradingRulesFieldInfo.ts`** — web copy aligned with native `TradingRulesFieldInfo.swift` (compliance vs informational wording).
- **`SettingsTradingRulesField`** — label, short description, expandable **Info** control per field.
- **`TradingAnalyticsPreferencesSection`** — `presentation="settings-v2"` uses semantic cards, V2 inputs/chips, and info keys; **legacy** presentation retained for non-Settings callers.
- **`tradingRulesSettingsChrome.ts`** — shared V2/legacy class hooks (no second preferences store).

**Unchanged:** `tradingPreferencesStore` mutations, `recordTradingPreferenceDiscovery` on successful save, `TradingRulesUnsavedChangesDialog` + `runAfterTradingRulesGuard` in `settings/page.tsx`, compliance helpers, Scorecard & Rules link to `#trading-analytics`.

---

## 2. Canonical destination

| Route | Behavior |
|-------|----------|
| `/settings#trading-analytics` | Trading Rules tab (canonical) |
| `/settings#rules` | Alias → same tab (IMP-16B) |

Entry points from Scorecard, Dashboard, Psychology, onboarding — **unchanged** (hash resolver only).

---

## 3. Form hierarchy (V2)

1. Lede + save bar (Discard / Save; disabled when clean)
2. Rule templates (draft-only apply)
3. **Trading profile** — style, sessions, instruments
4. **Rules** — core limits, scopes where applicable
5. **Advanced** — profit target, weekly loss, drawdown goal, planned hours, wait-after-loss
6. **Account dollar limits** — account picker + three overrides

No compliance charts or Scorecard duplication in Settings.

---

## 4. Native / web parity matrix (field inventory)

| Field | Label (UI) | Stored type | Default | Scope | Compliance | Coaching / analytics | Info only |
|-------|------------|-------------|---------|-------|------------|----------------------|-----------|
| `tradingStyle` | Trading style | enum \| null | null | Global | No | Stored reference | Yes |
| `preferredSessions` | Preferred sessions | string[] | [] | Global | Session compare | Reports | No |
| `primaryInstruments` | Primary instruments | string[] | [] | Global | Symbol compare | When non-empty | No |
| `targetRr` | Target R:R | number \| null | null | Global | Max R vs target | Performance | No |
| `maxTradesPerDay` | Max trades / day | number \| null | null | Global + scope | Daily cap | Dashboard / psych | No |
| `maxRiskPerTrade` | Max risk / trade | number \| null | null | Global | Entry risk | When trade has risk | No |
| `minAcceptableRr` | Min acceptable R:R | number \| null | null | Global | Planned R:R floor | Reports | No |
| `maxContractsPerTrade` | Max contracts | number \| null | null | Global | Size | When set | No |
| `allowedTradingDays` | Allowed weekdays | enum[] | [] | Global | Weekday flags | Eastern entry day | No |
| `dailyLossLimit` | Daily loss limit | number \| null | null | Global + scope | Daily stop | Post-limit flags | No |
| `consecutiveLossPause` | Consecutive losses | number \| null | null | Global | Streak pause | Priced loss streak | No |
| `breakevenTolerance` | Breakeven tolerance | number \| null | null | Global | **No** | **Not used** | Yes |
| `dailyProfitTarget` | Daily profit target | number \| null | null | Global + scope | Target / stop-after | When set | No |
| `stopAfterDailyProfitTarget` | Stop after target | boolean | false | Global | Post-target entries | With target | No |
| `maxWeeklyLoss` | Max loss / week | number \| null | null | Global + scope | Weekly cap | Eastern week | No |
| `maxDrawdownGoal` | Max drawdown goal | number \| null | null | Global | **No** | **Not used** | Yes |
| `plannedStartMinute` / `plannedEndMinute` | Planned hours | number \| null | null | Global | Window compare | Eastern | No |
| `waitAfterLossMinutes` | Wait after loss | number \| null | null | Global | Re-entry delay | Exit → next entry | No |
| Scope fields | Applies to | enum | per-store default | Global | Aggregation mode | Per rule | No |
| Override `dailyLossLimit` | Account daily loss | number + flags | off | Account | Replaces global for account | Analytics | No |
| Override `dailyProfitTarget` | Account profit target | number + flags | off | Account | Account target rules | Analytics | No |
| Override `maxDrawdownGoal` | Account drawdown | number + flags | off | Account | **No** | **Not used** | Yes |

Validation, parsers, and null/unset semantics — **unchanged** (`parseOptionalPositive`, `parseOptionalInteger`, etc.).

---

## 5. Manual save and unsaved protection

| Behavior | Implementation | Changed in 16F? |
|----------|----------------|-----------------|
| Draft vs baseline | `globalPrefs` / `savedGlobalPrefs`, `overrides` / `savedOverrides` | No |
| Dirty tracking | `hasUnsavedChanges` JSON compare | No |
| Persist | `saveAll` → `saveTradingPreferenceGlobal` + per-changed override | No |
| Partial override saves | Sequential per dirty account row | No |
| Discovery completion | `recordTradingPreferenceDiscovery` after successful save | No |
| Numeric blur | Updates **draft** only | No |
| Nav guard | `TradingRulesUnsavedChangesDialog` + page guard | No |
| `beforeunload` | When dirty | No |

---

## 6. Component boundaries

| Component | Role |
|-----------|------|
| `SettingsTradingRulesWorkspace.tsx` | Settings tab composition + header |
| `TradingAnalyticsPreferencesSection.tsx` | Data load, draft/save, sections (presentation prop) |
| `SettingsTradingRulesField.tsx` | Label + info toggle |
| `lib/analytics/tradingRulesFieldInfo.ts` | Help copy |
| `lib/settings/tradingRulesSettingsChrome.ts` | V2/legacy chrome |
| `TradingRuleScopeField.tsx` | Scope select + info (V2) |
| `TradingRuleTemplatesField.tsx` | Templates card + info (V2) |

---

## 7. Integration

| Consumer | Expectation |
|----------|-------------|
| Scorecard & Rules | Edit → `#trading-analytics` only | Verified in source |
| Dashboard widget | Reads saved prefs via existing stores | No change |
| Psychology Analytics / Coach | No auto-refresh on edit | No change |
| Onboarding discovery | Completes on **successful save** only | No change |

---

## 8. Appearance and responsive

- V2 cards, inputs, chips, info buttons under `[data-tt-settings-v2]`.
- Wide form stack (`tt-settings-v2-form-stack--wide`) for rules + overrides.
- Light / dark / OG via existing Settings canvas tokens.
- **Not verified in browser** this pass (see §10).

---

## 9. Verification

| Check | Result |
|-------|--------|
| `npm run test:settings-nav` | **21 tests pass** (+ manual-save + field-info inventory) |
| ESLint (touched Trading Rules files) | **2 pre-existing** `react-hooks/set-state-in-effect` in numeric draft sync (`NumberRule` / `OverrideRule`) — unchanged pattern |
| TypeScript project / production build | **Not run** (known unrelated blockers per IMP-16A) |
| Authenticated browser RTV | **Not run** |

---

## 10. Remaining gaps / Pass 2 / Pass 3

1. **Browser RTV** — all appearances, sidebar states, info popovers, account switch with dirty draft, Save & Exit flow.
2. **Desktop two-column field layout** — optional Pass 2 if PO wants denser desktop grid.
3. **Unsaved dialog V2 skin** — logic unchanged; optional visual alignment under `[data-tt-settings-v2]`.
4. **Account eligibility** — web still lists all `accounts` for overrides; native category gates **RTV** if PO requires parity.
5. **Native iOS field order / grouping** — web grouping matches existing web inventory; full native section order **RTV**.

---

## 11. Protected dependencies

**Confirmed unchanged:** Supabase schema/RLS, `tradingPreferencesStore`, compliance calculations, scorecard weighting, AI prompts/credits, broker integrations, account eligibility RPCs, feature flags, global appearance palettes, `SETTINGS_V2_NAV_SECTIONS`.

---

**Stop for product owner review** before IMP-16G.