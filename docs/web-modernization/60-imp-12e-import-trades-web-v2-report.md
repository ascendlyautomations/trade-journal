# IMP-12E — Import Trades Web V2 (Pass 1)

**Status:** Implemented — verification pending (PO visual + functional review)  
**Date:** 2025-12-01  
**Authority:** Web `/import` + `CsvImportPanel`, `lib/csvTradeParsers.ts`; iOS `CSVImportView` / broker import flows

---

## 1. Functionality inventory (confirmed)

### 1.1 Web import surfaces

| Surface | Role |
|---------|------|
| `/import` | Dedicated CSV import (this IMP) |
| `/app` (`InputTradeForm`) | Inline CSV upload + single-trade routing |
| `PostSetupImportModal` | Onboarding import with required account |
| `/settings#broker-integrations` | Tradovate/Rithmic broker sync (not duplicated here) |
| `BrokerTradovateLoginImportGate` | Post-login broker import modal |
| `/csv-support` | Unsupported format sample submission |

### 1.2 CSV pipeline (unchanged contracts)

| Stage | Implementation |
|-------|----------------|
| Parse | `papaparse` in `CsvImportPanel` / `InputTradeForm` |
| Map / build | `buildTradesFromParsedCsv`, `mapCsvHeadersToFields`, Tradovate + TradeZella detectors in `csvTradeParsers.ts` |
| Preview / diagnostics | `buildCsvImportDiagnostics`, `CsvImportDiagnosticsPanel` |
| Dedupe | `filterExistingCsvImportRows` via `import_fingerprint` per user (+ account scope) |
| Insert | `insertCsvTradesWithAccount` or `trades.insert` + `ensureImportedCsvAccountRegistered` when no account |
| Progress | `useUploadProgress` / `runUpload` real stage labels (not simulated %) |
| Rate limit | `consumeAppRateLimit("csv_import")` |
| Idempotency guard | `importingRef` blocks double submit |

### 1.3 Supported platforms (detection / docs)

From `CSV_SUPPORT_BROKERS` + parsers: **Tradovate**, **TradeZella**, **NinjaTrader**, **TopStep**, **Quantower**, **Other** (flexible header mapping). Broker hint is header/shape based (`detectCsvBrokerHint`) — platform chips on `/import` are **guidance only**.

**File format:** `.csv` only (`validateCsvUpload`).

**Not on web Pass 1:** Manual column mapping UI (iOS `CSVImportMappingView`), screenshot import wizard, import history table, downloadable error report, cancel in-flight server job.

### 1.4 Native iOS V1.1

| Step | iOS | Web `/import` Pass 1 |
|------|-----|----------------------|
| Choose file | `CSVImportView` + document picker | File input + optional drag-drop |
| Account load | `viewModel.loadAccountsIfNeeded` | `TradeAccountPicker` + create modal |
| Mapping | Dedicated mapping phase | Auto-map only (flexible headers) |
| Preview | `CSVImportPreviewView` | Diagnostics panel + sample table in panel |
| Result | `CSVImportResultView` | Feedback modal + upload progress |
| Broker | Settings integrations + `BrokerImportProgressView` | Link to `settings#broker-integrations` |

### 1.5 Entitlements (current code)

| Rule | Source |
|------|--------|
| CSV import on Free | `evaluateCsvImportGate` — always allowed |
| First import flags | `has_used_initial_import`, `markProfileCsvImportUsed`, `isInitialImport` on insert path |
| Pro gate on errors | `useProGate` / `fromError` on insert failures |
| Account limits | `assertCanCreateTradingAccount`, `FREE_PLAN_ACCOUNT_LIMIT` |

### 1.6 Duplicate prevention

- **Fingerprints** on insert rows; `filterExistingCsvImportRows` skips existing `import_fingerprint` for user (+ `account_id` when scoped).
- Re-import same file → duplicates skipped per existing rules (not new client dedupe).
- Repeated button clicks → `importingRef` + `loading` + upload manager.

### 1.7 Cross-surface reconciliation (unchanged)

Successful insert triggers existing paths: `notifyGettingStartedChecklistMaybeCompleted`, trade cache invalidation via `appDataCache`, streak invalidation, dashboard refresh on navigation — **no new global refresh**.

### 1.8 Confirmed parity gaps

| Gap | Severity |
|-----|----------|
| iOS manual mapping phase | P2 |
| Dedicated `/import` previously had no account picker (silent default account path) | **Fixed on web** — now matches onboarding modal requirement |
| Broker import UX not embedded on `/import` | Intentional — link only |
| Screenshot import | iOS-primary |

---

## 2. Behavioral change (web only, data integrity)

**`/import` now requires a selected destination account** before import (`requireSelectedAccount`), matching `PostSetupImportModal`. Removes accidental default `ensureImportedCsvAccountRegistered`-only path on this route.

`CsvImportPanel` still supports unscoped account when used elsewhere without `requireSelectedAccount`.

---

## 3. Layout (Pass 1)

| Layer | Decision |
|-------|----------|
| Scope | `[data-tt-import-v2]` + `importV2Canvas.css` |
| Desktop | Workflow column left; platform/broker guidance right |
| Methods | CSV vs Broker connection chips |
| Platform | Chips from `CSV_SUPPORT_BROKERS` |
| Upload | Compact dropzone + browse; diagnostics unchanged |
| Appearance | Semantic Light/Dark; TradeTraxs OG gradient page |

---

## 4. Files delivered

| Path | Role |
|------|------|
| `app/import/page.tsx` | Thin entry |
| `app/import/layout.tsx` | V2 CSS import |
| `app/components/import/ImportPageContent.tsx` | Guided workflow + account picker |
| `app/components/import/importV2Canvas.css` | Semantic tokens |
| `lib/csvImportPlatformGuidance.ts` | Contextual export copy (non-parser) |
| `app/components/CsvImportPanel.tsx` | Optional V2 props: drag-drop, suppress help, hide JSON preview, button class |

**Unchanged (protected):** `csvTradeParsers.ts`, `filterExistingCsvImportRows`, broker API routes, RLS, iOS.

---

## 5. State ownership

- File parse state: local to `CsvImportPanel` (cleared on success / failure cancel).
- Accounts: loaded in `ImportPageContent` from `accounts` table (same pattern as onboarding modal).
- No new import job store.

---

## 6. Verification

| Check | Result |
|-------|--------|
| `csvImportFingerprint.test.ts` + `csvImportGate.test.ts` | **Pass** (4 tests) |
| ESLint touched paths | **Pass** (after lint fix) |
| `tsc` / `npm run build` | **Blocked** — unrelated `PsychologyCoachChat.tsx:274` |
| Live CSV import / broker RTV | **Not run** |
| Cross-platform import parity | **Not run** |

---

## 7. Pass 2 / Pass 3 backlog

| ID | Item |
|----|------|
| P2-IMP-001 | Browser RTV: methods, platforms, dropzone, diagnostics, 3 appearances |
| P2-IMP-002 | Portaled account picker token pass under `[data-tt-import-v2]` |
| P2-IMP-003 | Post-import next actions (View Trades / Dashboard links) |
| P3-IMP-001 | Column mapping parity with iOS when product approves |
| P3-IMP-002 | Numeric RTV vs iOS on shared fixtures |
| P3-IMP-003 | Sidebar nav audit: Import vs Add Trade vs Integrations placement |

---

## 8. Protected-path confirmation

No changes to native iOS, migrations, RLS, shared parsers, broker integration APIs, duplicate fingerprints, or billing.

**Psychology Coach build blocker:** documented only.

**Stop for product owner review.** No commit, push, or deploy.