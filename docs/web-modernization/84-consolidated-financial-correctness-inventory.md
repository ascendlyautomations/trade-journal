# Consolidated Financial Correctness Verification Inventory

**Package:** CLOSURE-01 · **Authority:** [MF-001](./75-mf-001-analytics-clarification.md) + IMP-03C/18A/18B reports  
**Date:** 2025-12-02  
**Classification:** **A** correctness issue · **B** functional parity gap · **C** correct with arch/perf opportunity · **D** unverified runtime

No analytics formulas or RPCs were modified in CLOSURE-01.

---

## Journal & trade detail (IMP-03C)

| Topic | Class | Evidence | Runtime verification |
|-------|-------|----------|-------------------|
| Targeted vs realized R:R | **C** | Separate metrics via `buildJournalRrPresentation` + `resolveRealizedRr` | Compare owner trade vs iOS on staging |
| P&L presentation | **C** | `formatMoneyUnknown` + tone | RTV light/dark |
| Psychology block | **C** | `tradeHasJournalPsychology` gating | RTV with/without fields |
| Copy-trading account scope | **D** | Existing trade account display helpers | RTV multi-account |
| **Compared to Your Trades** | **B** | FIND-03A-010 placeholder only | Not analytics until Pass 2/3 |
| Comparison analytics RPCs | **B** | Not activated (program rule) | MF-001 scenarios |

---

## Trading payouts (IMP-18A)

| Topic | Class | Evidence | Runtime verification |
|-------|-------|----------|-------------------|
| Payout aggregation (`buildPayoutHistoryItems`) | **C** | Unchanged logic | RTV ledger + cycle totals |
| Achievement ↔ history dedup | **C** | `payoutAchievementsMissingFromHistory` + unit tests | Spot-check unmatched achievements on staging |
| Double-count same payout in multiple sources | **C** (not demonstrated) | Cycle vs achievement test cases | **Scenario D7** — funded cycle + achievement same day |
| Trading-day bucketing (calendar) | **D** | `WithdrawalsCalendar` presentation | RTV timezone edges |
| Equity curve totals | **D** | Existing aggregation in hook | Compare to iOS export |
| Account filter scope | **D** | Filter state in page content | RTV multi-account |
| Live vs prop classification | **C** | `isPropPayoutHistoryItem` tests | RTV eval vs live accounts |

---

## Expense tracker (IMP-18B)

| Topic | Class | Evidence | Runtime verification |
|-------|-------|----------|-------------------|
| Expense aggregation / month bars | **C** | Same `expandPropFirmExpenses` pipeline | RTV CSV vs on-screen totals |
| Category grouping | **C** | Presentation layer only | RTV long category lists |
| Prop firm profitability bridge | **D** | Payout assignments + overview | Cross-check with IMP-07A |
| Tax reserve percent | **C** | `saveTaxReservePercent` unchanged | RTV preset/custom |
| Recurrence expansion | **C** | Existing expand helpers | RTV recurring series |
| Filter scope consistency | **D** | Tax year + account filters | RTV |
| Demo preview numbers | **C** | `buildDemoExpenseTrackerBundle` isolated | Must not match user totals in export RTV |

---

## Cross-cutting (Dashboard, Calendar, MF-001)

| Topic | Class | Notes |
|-------|-------|-------|
| Trading-day bucketing (journal analytics) | **A/B** | Client-side calendar day semantics per MF-001 | Pass 3 analytics loader |
| Streak calculations | **D** | Not touched in 03C/18A/18B | Dashboard RTV |
| Portfolio vs account-level dashboard | **B/D** | MF-001 open | Staging compare to iOS |
| Payout → achievement sync | **C** | Existing withdrawal mutations | Mutation RTV on staging |

---

## Prepared MF-001 runtime scenarios (staging — not executed)

| ID | Scenario | Surfaces |
|----|----------|----------|
| MF1-01 | Owner journal trade with planned R:R + realized points | Trade detail, trades list |
| MF1-02 | Cross-timezone session trade near midnight | Calendar, dashboard day bucket |
| MF1-03 | Multi-account payout same calendar week | Withdrawals summaries |
| MF1-04 | Prop achievement without ledger row | Withdrawals history |
| MF1-05 | Prop achievement **with** cycle row (dedup) | Withdrawals history |
| MF1-06 | Expense month bar vs CSV export totals | Expense tracker |
| MF1-07 | Tax year filter boundary (Dec 31 / Jan 1) | Expense tracker |
| MF1-08 | Assigned prop payout firm name in overview | Expense + withdrawals |
| MF1-09 | Dashboard financial tile after payout mutation | Dashboard + withdrawals |
| MF1-10 | Comparison placeholder — must **not** show fabricated stats | Trade detail |

---

## CLOSURE-01 statement

Potentially incorrect financial values are **not** reclassified as performance-only work in this inventory. Numeric parity remains **blocked** on staging RTV (MF-016).