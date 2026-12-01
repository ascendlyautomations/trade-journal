# IMP-02E — Performance by Weekday & Performance by Hour (investigation only)

**Status:** Investigation complete — **no implementation** (awaiting PO review).  
**Scope:** Web dashboard V2 weekday/hour charts vs native iOS V1.1.  
**Protected paths:** Untouched (no iOS, backend, shell, palettes, flags, RPC changes).

---

## A. Native Performance by Weekday

**Source references**

| Layer | Path |
|--------|------|
| Section wiring | `native-ios/.../Dashboard/DashboardChartsSection.swift` — `weekdaysBlock`, title `"Weekdays"`, info `DashboardChartInfo.weekdays` |
| View | `native-ios/.../Dashboard/DashboardChartVisuals.swift` — `DashboardWeekdayHeatmapView` |
| Metrics | `native-ios/.../Dashboard/DashboardChartMetrics.swift` — `weekdayHeatmapBars`, `futuresWeekday` |
| Trading day | `native-ios/.../DashboardTradingDayKey.swift` — 6 PM America/New_York rollover from **`trade.entryAt`** |
| Model | `native-ios/.../DashboardPresentationModels.swift` — `DashboardBarPoint` (`label`, `value`, `tradeCount`, `winRate`) |
| Drilldown | `DashboardViewModel.browseWeekday`, `TradeHistoryViewModel` futures weekday filter |

**What it displays**

- **Chart type:** Fixed-height (~62pt) **heatmap column row** — seven equal slots (Mon–Sun), not a line chart.
- **Metric:** Sum of **realized net P&L** per futures trading day (6 PM ET rollover).
- **Buckets:** All 7 weekdays always shown; Sat/Sun included.
- **Visual encoding:** Rounded columns with **profit/loss fill intensity** (`abs(value)/maxAbs`); inactive cells use neutral plot fill and a `·` glyph.
- **Best/worst:** Caption row — `Best {day} · {money}` / `Worst {day} · {money}` when net ≠ 0.
- **Highlight rings:** Best/worst day columns get a subtle stroke.
- **Zero baseline:** N/A (columns grow from bottom; sign encoded by color, not position).
- **Tooltip / inspect:** Press-and-hold + horizontal drag → `DashboardBarPointInspectTooltip`: day label, signed currency, `{count} trades · {winRate}% win rate` when available.
- **Tap:** Quick tap → `onBrowseWeekday` opens trades list filtered to that futures weekday.
- **Empty state:** `DashboardChartEmptyCopy` — *"Complete a few more trades to unlock your weekday heatmap."* when no `abs(value) > 0.01`.
- **Info copy:** Futures day rolls at 6 PM ET; entry at/after 6 PM counts on next calendar day.
- **Free vs TraxPro:** **Free and Pro** — weekdays appear in `standardChartsContent` and TraxPro layouts (`DashboardChartsSection`).

**Calculations**

- Include trades with priced `realizedPnL`.
- Weekday from `DashboardTradingDayKey.key(for: trade)` → calendar weekday of that key (Mon=0 … Sun=6 in heatmap labels).
- Per bucket: aggregate P&L, trade count, wins (P&L &gt; 0) → win rate.

---

## B. Native Performance by Hour

**Source references**

| Layer | Path |
|--------|------|
| Section | `DashboardChartsSection.swift` — `tradingHoursBlock`, title `"Trading Hours"` (TraxPro path) |
| View | `DashboardChartVisuals.swift` — `DashboardHourTimelineView` |
| Metrics | `DashboardChartMetrics.swift` — `hourHeatmapBars`, `localHourHighlights` |
| Drilldown | `browseHour(label:)` |

**What it displays**

- **Chart type:** **24-hour timeline** (~88pt plot) — one micro-bar per hour (0–23).
- **Metric:** Net realized P&L summed by **entry hour in America/New_York** (`calendar.component(.hour, from: trade.entryAt)`).
- **All 24 hours** always rendered; inactive hours show 3pt neutral stub.
- **Visual encoding:** Bar height ∝ `abs(P&L)`; color profit/loss with intensity; highlighted inspect stroke on drag.
- **Header:** “Peak hour” + `{HH display} · signed $`.
- **Best/worst chips:** Uses `DashboardHourHighlights` when **&gt;1 distinct hour with data**; else derived from points.
- **Axis:** 12a / 6a / 12p / 6p / 12a labels below plot.
- **Tooltip:** Same `DashboardBarPointInspectTooltip` (signed P&L, trade count, win rate).
- **Tap / drag:** Tap → browse trades for hour; drag to inspect.
- **Empty / hidden:** Block omitted unless `hourHeatmap` has any `abs(value) > 0.01` (chart can show with **single active hour**).
- **Free vs TraxPro:** **TraxPro only** in production chart order (`tradingHoursBlock` in `traxsProChartsContent`); not in free `standardChartsContent`.

**Calculations**

- Entry time only (not exit) for hour bucket.
- `localHourHighlights`: requires **more than one** populated hour key in the internal map (same as web gating for best/worst labels, but **does not suppress the chart**).

---

## C. Current web implementation

### Data pipeline (shared)

| Step | Implementation |
|------|----------------|
| Trades | Cached rows on `app/(app)/dashboard/page.tsx` → filtered by account, copy group, mode, timeframe, public-only, etc. |
| Analytics hook | `useDashboardAnalytics.ts` (`useMemo` over `filteredTrades`) — **client-side only**; no Dashboard V3 bootstrap on web (`docs/web-modernization/13-dashboard-analytics-parity-checklist.md`). |
| P&L filter | `knownPnl` — null/empty P&L **excluded** (never treated as $0). |

### Weekday

| Step | Code |
|------|------|
| Timestamp | `resolveDashboardTradeTimeSource(trade)` — entry_time → exit_time → trade_date (noon) → created_at |
| Futures day | `getTradingWeekday(resolved)` → `getTradingDayKey` + 6 PM ET rollover (`lib/formatDate.ts`, aligned with `DashboardTradingDayKey`) |
| Aggregate | Sum P&L into `weekdayMap` for **Mon–Fri only** (`tradingLongToShort` drops Saturday/Sunday) |
| Output | `weekdayData: { day: "Mon" \| … \| "Fri", pnl: number }[]` (always 5 points) |

### Hour

| Step | Code |
|------|------|
| Timestamp | Same `resolveDashboardTradeTimeSource` (not entry-only) |
| Hour | `parseHourFromEntryOrExit` → `easternHour` (America/New_York) or `HH:MM` parse |
| Aggregate | `hourlyMap[0..23]` += P&L |
| Validity flag | `hasValidTradingHoursData = Object.keys(hourlyMap).length > 1` |

### Rendering surfaces

| Surface | Weekday | Hour |
|---------|---------|------|
| **V2 desktop mosaic** | `DashboardDesktopTerminal` `presentation="chartsOnly"` → **`SignedColumns`** (5 columns, bidirectional bars from zero line) inside **TraxPro-only** `isPro` “When You Perform Best” | Same → **24 `SignedColumns`**; body only if `hourData.hasValidTradingHoursData`; x-labels sparse (`hour % 6 === 0` only) |
| **Mobile web** | `MobileWebDashboardWeekdays` — iOS-like 5-column heatmap + best/worst captions | `MobileWebDashboardHourTimeline` — 24-bar timeline + peak/best/worst (`mobileWebDashboardHourBarsHaveSignal`: any activity) |
| **Legacy desktop analytics** | `DashboardWeekdayChart` — **Recharts line** (not used in V2 mosaic) | N/A in that component |
| **Free tier web** | Weekday/hour blocks **not rendered** in desktop terminal when `!isPro` (unlike iOS free weekdays) | Hidden for free on desktop |

---

## D. Root cause — why data appears missing or wrong

### Confirmed

1. **Hour chart desktop gate (`hasValidTradingHoursData`)**  
   Requires **&gt;1 distinct hour bucket**. Trades with only `trade_date` (midnight/noon synthetic time), identical entry times, or missing entry/exit times that collapse to one ET hour → **entire “Performance by Hour” panel shows empty copy** even when total P&L exists.  
   *Mobile web does not use this gate* (shows timeline if any `abs(value) > 0.01`).

2. **Trades without resolvable entry/exit time**  
   `resolveTradingTimeSourceForKey` returns `null` when `entry_time` and `exit_time` are empty. Fallback `trade_date` / `created_at` still buckets weekdays but **forces a single wall-clock hour** (often 12:00 ET) for hour analytics → fails the “&gt;1 hour” rule.

3. **Weekend P&L omitted on web weekday chart**  
   Futures-session trades whose trading day falls on **Sat/Sun** are aggregated in native `weekdayHeatmap` but **silently dropped** on web (`tradingLongToShort` has no Sat/Sun). Can yield **all-zero Mon–Fri** while trades exist (mobile empty copy: “unlock your weekday heatmap”).

4. **Zero P&L columns invisible on desktop**  
   `SignedColumns` sets **height 0** when `value === 0`, so profitable days with offsetting losses on other days can look “empty” compared with iOS heatmap (always shows column chrome).

5. **V2 Pro gating**  
   Weekday/hour in desktop mosaic sit under `{isPro ? …}` — **free web users see neither**, unlike iOS weekdays on free tier.

6. **Presentation regression risk (IMP-02D)**  
   V2 CSS caps `.flex.h-36` height on mosaic charts — can **compress** `SignedColumns` further (suspected UX issue; separate from aggregation).

### Suspected (need RTV with PO account)

7. **Timestamp priority vs iOS**  
   iOS weekday key uses **`entryAt` only**; web `resolveDashboardTradeTimeSource` may use **exit_time** when entry is missing → different weekday/hour bucket for incomplete rows.

8. **Hour bucket: exit vs entry**  
   When only `exit_time` is present, web buckets by exit hour; iOS always **entry hour**.

9. **Desktop vs mobile mismatch**  
   Same `hourData` can show on phone but **not** on desktop due to `hasValidTradingHoursData`.

### Not primary cause (unless data truly absent)

- Filter state / copy trading — uses same `filteredTrades` as rest of dashboard (if KPIs populate, filters are likely fine).
- Web V3 RPC — **not in path** for these charts today; parity is hook vs `DashboardChartMetrics` client mirror on iOS, not a missing RPC.

---

## E. Visual and functional parity matrix

| Feature | Native weekday | Web V2 desktop | Web mobile |
|---------|----------------|------------------|------------|
| Chart metaphor | 7-day heatmap columns | 5 signed columns / line elsewhere | 5-day heatmap (closer) |
| Sat–Sun | Yes | No | No |
| P&L on chart | Color intensity + sign glyph | Bar length only | Color intensity |
| Trade count / win rate | Tooltip | None | None |
| Best / worst captions | Yes | None (desktop) | Yes |
| Inspect drag tooltip | Yes | None | None |
| Tap → filtered trades | Yes | None | None |
| Futures 6 PM info | Info sheet | Subtitle only on line chart | Empty copy only |
| Empty state semantics | Activity-based | Zeros invisible | Activity-based |
| Free tier visibility | Yes | No (Pro section) | Partial (mobile tabs) |

| Feature | Native hour | Web V2 desktop | Web mobile |
|---------|---------------|----------------|------------|
| 24-hour timeline | Yes | 24 signed columns (if gated) | Yes |
| Entry hour ET | Yes | entry/exit fallback | Same data |
| Peak hour header | Yes | No | Yes |
| Best/worst + $ | Yes | Text only when gate passes | Yes |
| Axis 12a–12p | Yes | Sparse labels (6h) | Yes |
| Tooltip stats | Yes | None | `title` attr only |
| Single-hour portfolios | Chart shown | **Hidden** | Chart shown |
| Pro only | Yes | Yes | Pro tabs |

---

## F. Proposed redesign (desktop & mobile web)

**Design reference:** Native `DashboardWeekdayHeatmapView` + `DashboardHourTimelineView` (V1.1), styled with **Web V2 tokens** (`--tt-positive`, `--tt-negative`, `--tt-surface-nested`, caption typography).

### Performance by Weekday (web)

- **Desktop:** Seven-column heatmap card in V2 mosaic (replace `SignedColumns`); best/worst row; hover tooltip with P&L, trades, win rate; optional click → existing journal/filter route (if web has parity hook; else defer).
- **Mobile:** Extend `MobileWebDashboardWeekdays` to **7 days**; add press/long-press inspect pattern mirroring iOS; reuse V2 tokens (already partially done).
- **Subtitle:** “Futures day, 6 PM ET” on card.

### Performance by Hour (web)

- **Desktop:** Replace gated `SignedColumns` with `MobileWebDashboardHourTimeline`-class **24-bar timeline** (wider, ~88–112px plot), peak hour header, best/worst chips, axis labels — always show when **any hour has signal** (align with iOS + mobile web).
- **Mobile:** Already closest; add inspect tooltip with trade count / win rate when data extended.
- **Pro gating:** Match iOS — hours **Pro-only**; weekdays **available on free** (product decision: align web free tier with iOS).

### Interactions

- **Desktop:** Hover = tooltip; click = browse trades (wire to existing trade list filters if available).
- **Mobile:** Tap + long-press drag inspect (match native).

---

## G. Implementation plan (post-approval)

**Data (`useDashboardAnalytics.ts` — web-only)**

1. Add `weekdayHeatmapData: DashboardBarPoint[]` — Mon–Sun, each with `pnl`, `tradeCount`, `winRate` (mirror `weekdayHeatmapBars` logic; reuse `getDashboardTradingDayKey` + weekday index).
2. Change hour validity to `hasHourActivity = Object.values(hourlyMap).some(v => abs(v) > 0.01)`; keep best/worst only when `distinct hours > 1`.
3. Add optional `resolveEntryTimeForHourBucket(trade)` — **entry_time only**, then `null` (match iOS); do not use exit for hour aggregation.
4. Optionally align weekday bucket to **entry-based trading day key only** for parity with `DashboardTradingDayKey.key(for: trade)` (may shift buckets vs current exit fallback).
5. Unit tests: rollover 6 PM ET, weekend buckets, single-hour map, HH:MM + `created_at` pairing, missing times.

**Components (new / consolidate)**

1. `app/components/dashboard/charts/DashboardBarHeatmap.tsx` — shared column heatmap (weekday 7 or hour 24 props).
2. `app/components/dashboard/charts/DashboardBarInspectTooltip.tsx` — V2 tooltip shell.
3. Refactor `MobileWebDashboardWeekdays` / `MobileWebDashboardHourTimeline` to consume shared primitives OR thin wrappers.
4. `DashboardDesktopTerminal` + `DashboardV2ChartsMosaic`: swap `SignedColumns` for heatmap/timeline; **move weekday block outside `isPro` gate** if PO confirms iOS parity.
5. Deprecate desktop `SignedColumns` for these two charts only (keep for hourly panel in legacy paths until migrated).

**No changes**

- Supabase, RPCs, flags, iOS, shell, global palettes.

---

## H. Blockers and protection

| Item | Notes |
|------|--------|
| **Dashboard V3 web bootstrap** | Not required for fix if hook math + UI are corrected; enabling V3 is a **separate IMP** (checklist § deferred). |
| **Trade browse drilldown on web** | iOS has `browseWeekday` / `browseHour`; web may need journal deep-link — confirm existing route or scoped follow-up. |
| **Free vs Pro weekday visibility** | Product call: iOS shows weekdays on free; web V2 hides both charts inside Pro block. |
| **RTV / numerical parity** | PO must run same scope on iOS vs web after data fixes; no invented sample data. |

**Protection confirmation:** This investigation did not modify native iOS, shell, header, sidebar, Supabase, RPCs, flags, or unrelated analytics.

**Next step:** PO reviews this document → approve implementation plan (IMP-02F or scoped follow-on) before code changes.