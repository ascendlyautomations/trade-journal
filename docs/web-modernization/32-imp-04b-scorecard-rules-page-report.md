# IMP-04B — Scorecard & Rules Page Redesign (Pass 1)

**Status:** Implemented — verification pending (PO visual review)  
**Date:** 2025-11-30  
**Route:** `/scorecard` (unchanged)  
**Page title / nav:** **Scorecard & Rules**

---

## 1. New layout

| Order | Section |
|-------|---------|
| 1 | Scope toolbar (account, mode, timeframe + evaluation disclaimer) |
| 2 | **40/60 grid (≥960px):** Trading Scorecard (left) · Discipline Breakdown (right), equal height |
| 3 | Psychology navigation (matched cards) |
| 4 | Trading Rules Compliance (full `TradingRulesCompliancePanel`, non-compact) + per-rule breakdown |
| 5 | Your Trading Rules (read-only configured values + Edit Rules → `/settings#trading-analytics`) |

Dashboard widget title remains **TradeTraxs Scorecard** (unchanged).

---

## 2. Reused functionality (no new calculations)

- `buildTradingScorecard` / `useTradingScorecard` — unchanged.
- `useTradingRulesCompliance` + `TradingRulesCompliancePanel` — same as dashboard.
- `loadTradingPreferenceBundle` context for configured rules display.
- Historical revision semantics preserved via existing analytics builder (`usesHistoricalRevisions` copy).

---

## 3. Native parity notes

- Score ring, gate chips, adherence rows, insights — IMP-04A behavior retained in split cards.
- Rules compliance on dedicated page aligns with iOS dashboard + analytics detail direction (combined hub).
- Category collapsible panels still deferred (not on shipping native detail).

---

## 4. Navigation updates (authorized shell-only labels)

- `lib/desktopAppNavConfig.ts` → Scorecard & Rules
- `lib/desktopShellPageTitle.ts` → Scorecard & Rules
- `lib/mobileWebTabBar.ts` → Scorecard & Rules

---

## 5. Verification

| Check | Result |
|-------|--------|
| ESLint (scorecard page/components) | **Pass** (pre-existing dashboard scorecard warnings only) |
| `tradingRulesCheckSummary.test.ts` | **Pass** |
| `scorecardVisualSupport.test.ts` | Unchanged (Pass) |
| `npm run build` | **Blocked** — concurrent `npm run dev` (`.next/dev/lock`) |
| Authenticated browser RTV | **Not run** |

---

## 6. Remaining limitations

- Scope toolbar does not include custom date range picker (dashboard parity Pass 2).
- `TradingRulesCompliancePanel` inner markup still legacy; neutralized under `[data-tt-scorecard-v2]`.
- Double `useTradingRulesCompliance` in compliance section vs configured summary hook instances — acceptable Pass 1 (cached bundle).

---

## 7. Protected paths

No native iOS, Supabase, scorecard/rules evaluation definitions, flags, or global palette edits.

---

## 8. Lessons (playbook)

1. **Combined page = compose existing panels**, not a second rules engine.
2. **40/60 hero split** with `align-items: stretch` — avoid full-width ring-only cards.
3. **Scope toolbar** must distinguish **evaluation scope** vs **current configured rules** in copy.
4. **Psychology destinations** need equal card chrome, not button vs text link pairing.