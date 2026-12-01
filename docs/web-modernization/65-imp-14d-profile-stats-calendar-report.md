# IMP-14D — Profile Web V2 Statistics and Calendar

**Status:** Implemented — **awaiting product owner visual and functional review** before IMP-14E  
**Date:** 2025-12-01  
**Depends on:** [IMP-14B](./62-imp-14b-profile-shell-header-stats-tabs-report.md), [IMP-14C](./63-imp-14c-profile-trades-clips-posts-report.md), [IMP-14A](./61-imp-14a-profile-web-v2-preflight-report.md)

---

## 1. Executive summary

| Area | Outcome |
|------|---------|
| **Stats tab** | V2 layout under `tt-profile-v2-stats-tab`: mode chips, 2→4 metric grid, session breakdown, bounded equity panel (`profileV2StatsCalendar.css`) |
| **Calendar tab** | V2 unified month grid via `Calendar` `appearanceV2` + profile-scoped day cells; day detail + modals unchanged semantically |
| **Data** | **Unchanged** — `rpc_v1_profile_statistics_bootstrap`, calendar `fetchAllTradesForAnalytics` when tab active, `getDashboardTradingDayKey` aggregation |
| **Dashboard / journal** | No edits to `/dashboard` or `/calendar` routes |
| **Galleries / shell** | Preserved IMP-14B/14C |

---

## 2. Native / web parity — statistics

| Metric / control | Native (reference) | Web (after 14D) | Parity |
|------------------|-------------------|-----------------|--------|
| Mode filter (All / Eval / Funded / Live) | Supported | Same chips | **UI** aligned; numeric source RPC |
| Profit factor, avg win/loss, P/trade | Analytics bootstrap | RPC `modes.*` via `mapProfileStatisticsMode` | **RTV** vs iOS Analytics V2 |
| Biggest win/loss, long count, streaks | Bootstrap | Same RPC fields | **RTV** |
| Session breakdown | Tagged sessions | Same `session_breakdown` | **RTV** |
| Equity curve | Equity points array | `ProfileEquityLineChart` (bounded height) | **Presentation** aligned; data same RPC |
| Overview band (header) | `public_stats` + client streak | `ProfileOverviewStats` — **unchanged** | **Known** band vs tab definition drift (Pass 3) |
| Extra dashboard charts (symbol, weekday, hold) | Private analytics | **Not shown** on profile | **By design** — not authorized on profile |

**Numerical parity corrections** (bootstrap gating, Analytics V2 flag, streak source) remain **Pass 3** — no RPC or definition changes in 14D.

---

## 3. Native / web parity — calendar

| Feature | Native Profile | Web Profile (14D) | Parity |
|---------|----------------|-------------------|--------|
| Month prev/next | Yes | Yes | **Yes** |
| Year view | iOS journal has year mode | **Not on profile** | **Gap** — documented; journal-only |
| Day P&L coloring | Authorized public P&L | Win/loss/breakeven cells | **Same data path** |
| Trade count per day | Supported | `N tr` on V2 cells | **Improved visibility** |
| Week subtotal | — | Week pill (existing) | **Preserved** |
| Day trade list + modal | Profile cards | `ProfileCalendarDayTradeRow` / modal | **Unchanged behavior** |
| Trading-day key | Platform contract | `getDashboardTradingDayKey` | **Unchanged** (document DST in RTV) |
| Mobile web calendar tab | iOS yes | Web redirects mobile to Trades (pre-existing) | **Unchanged** |

---

## 4. Reused presentation primitives

| Primitive | Source inspiration | Profile variant |
|-----------|---------------------|-----------------|
| Calendar day cell semantics | `calendarV2Canvas.css` | `tt-profile-v2-cal-day-cell*` under `[data-tt-profile-v2]` |
| Metric cards | Dashboard V2 card tokens | `tt-profile-v2-analytics-stat` |
| Equity chart | `ProfileEquityLineChart` + dashboard height discipline | `tt-profile-v2-equity-chart-wrap` (`min-h-0`, capped height) |
| Mode toggles | Feed/Explore scope chips | `tt-profile-v2-analytics-mode-btn` |

---

## 5. Financial visibility & privacy

- Stats metrics still gated by `canViewTrades`, `statsVisible`, and RPC nulls (`—` not `0`).
- Calendar uses **public** analytics rows filtered by `profileTradeMatchesStatisticsMode` + `is_public !== false` (same as pre-14D).
- Visitor account identifiers: `showAccountIdentifiers={isOwnProfile}` preserved.
- No RLS, repository, or privacy helper changes.

---

## 6. Performance & data ownership

| Item | Status |
|------|--------|
| Eager `rpc_v1_profile_statistics_bootstrap` on profile load | **Unchanged** (Pass 3: gate on Stats tab) |
| Calendar full-history fetch when tab active | **Unchanged** |
| `backendV2.profile` | **OFF** |
| Stale profile guards (`setStatisticsReady(false)` on profile id change) | **Unchanged** |

---

## 7. Files changed

| File | Change |
|------|--------|
| `profileV2StatsCalendar.css` | **Added** — stats + calendar V2 tokens |
| `ProfileStatisticsTab.tsx` | V2 layout, loading/error/empty semantics |
| `ProfileCalendarTab.tsx` | V2 skeleton; `appearanceV2` on `Calendar` |
| `Calendar.tsx` | Optional `appearanceV2` profile grid (legacy path untouched) |
| `ProfileEquityLineChart.tsx` | Stroke uses `var(--tt-positive)` |
| `app/profile/[id]/page.tsx` | CSS import |

---

## 8. Verification

| Check | Result |
|-------|--------|
| Turbopack compile | **Passed** |
| `tsc` (full build) | **Failed** — unrelated `ImportPageContent.tsx:260` |
| ESLint (touched files) | **Passed** (Calendar pre-existing hook warning) |
| Automated profile stats tests | **None found** in tree |
| Browser RTV (owner/visitor, hidden P&L, tab switch, appearances) | **Not performed** |
| iOS numeric cross-check | **Not performed** |

---

## 9. Pass 3 / remaining gaps

- IMP-14A-F004/F005 — bootstrap + unbounded fetch gating  
- IMP-14A-F002 — trades/analytics V2 RPC cutover  
- Profile overview band vs Stats tab numeric drift  
- Calendar year mode on profile (if product wants journal parity)  
- Gate statistics RPC to Stats tab visit  

---

## 10. Protected paths (confirmed)

No changes to Supabase, RLS, RPC contracts, feature flags, Dashboard page, private journal Calendar page, IMP-14C galleries, Feed packages, or native iOS.

---

**No commit, push, or deploy.** Stop for PO review before **IMP-14E**.

*End of IMP-14D*