# IMP-12D — Streaks Web V2 (Pass 1)

**Status:** Implemented — verification pending (PO visual + functional review)  
**Date:** 2025-12-01  
**Authority:** Web `/streaks` + `lib/userStreaksLogic.ts`, `lib/userStreaksCache.ts`; iOS trade-outcome streaks on Dashboard/Profile stats (no dedicated native Streaks screen in repo)

---

## 1. Functionality inventory (confirmed)

### 1.1 What Streaks means in product (authoritative)

| Streak type | Qualifies when | Unit | Weekend / gap rules | Date basis |
|-------------|----------------|------|---------------------|------------|
| **Trading journal** | At least one trade exists on a **weekday** (any trade in analytics cache) | Weekdays | Weekends **skipped** in active set and **do not break** consecutive weekday runs | **Local calendar day** from `entry_time` → `exit_time` → `created_at` → `date` (`toLocalDateKey`) — **not** 18:00 ET futures day |
| **Posting** | At least one posting event on a weekday: public trade `created_at`, profile post, or reel (`user_streak_milestone_bundle` RPC or legacy queries) | Weekdays | Same weekday semantics as journal | Local calendar day from posting timestamps |
| **Winning** | Consecutive **trades** with `pnl > 0` in chronological order | Wins (trades) | N/A (trade-level, not day-level) | Sort: `entry_time` → `exit_time` → `created_at`; **break-even does not increment or reset** |

**Not surfaced on `/streaks` (but computed in shared logic):** `currentLoss` / `longestLoss` in `computeTradeOutcomeStreaks` — iOS Profile stats show max win/loss streaks; web page historically showed **winning only**.

**Not present on web or in this IMP:** Activity calendar/heatmap, streak sharing, streak notifications, daily check-in streaks, losing-streak card on dedicated page, account-type filters, historical streak records table, streak freeze, copy-trade dedup beyond trade list membership (streaks use same `appDataCache` trades as analytics).

### 1.2 Native iOS V1.1

| Capability | Location | Parity |
|------------|----------|--------|
| Trade win/loss runs (incl. break-even as `even`) | `DashboardChartMetrics.localStreaks`, `useDashboardAnalytics.calculateStreaks` (web dashboard) | **Differs** from `/streaks` winning streak on break-even semantics |
| Profile best win / largest loss | `StatsContainerView` streaks section | Web `/streaks` does not show loss streak card |
| Journal / posting weekday habit streaks | **Not found** in native-iOS grep | **Web-authoritative** habit streaks (`userStreaksLogic`) |
| Dedicated Streaks tab/screen | `AppRoute.streaks` exists; **no Streak feature module** in repo | Web `/streaks` is primary dedicated surface (parity doc P4) |
| System milestones from streak signals | Achievements / profile milestones path | Web: `SystemMilestonesSection` on **Achievements** milestones filter only |
| Dashboard streak chip | `DashboardStreakSnapshot` from bootstrap / local trades | Uses dashboard `calculateStreaks`, not `useUserStreaks` |

### 1.3 Web (preserved behavior)

| Capability | Implementation |
|------------|----------------|
| Data load | `useUserStreaks` → `ensureUserStreaksLoaded` → `ensureAnalyticsTradesHistory` + `user_streak_milestone_bundle` RPC (legacy fallback) |
| Client compute | `userStreaksLogic.ts` — **unchanged** in this IMP |
| Cache / invalidation | `userStreaksCache.ts`; `invalidateUserStreaksCache` on trade cache changes (`appDataCache`), posts/reels create |
| Entitlements | **Free** — no TraxPro gate on `/streaks` nav |
| Milestones UI | Signals in cache; unlock UI remains on **Achievements → Milestones** |

### 1.4 Confirmed parity gaps (Pass 2+)

| Gap | Severity |
|-----|----------|
| Dashboard / iOS profile win-loss streak vs `/streaks` winning streak (break-even) | P1 — MF-029 |
| No native equivalent for journal/posting weekday streaks | Documented — web leads |
| No activity calendar on either platform for habit streaks | P3 if product wants heatmap |
| iOS `AppRoute.streaks` without in-repo screen | P2 — deep link / future native page |
| Loss streak visible on iOS profile, not on web `/streaks` | P2 |

---

## 2. Trading-day and timezone boundaries

- **Journal & posting:** Browser **local** `Date` calendar components via `toLocalDateKey` — no `18:00 ET` trading-day normalization.
- **Winning streak:** Trade chronological timestamps as above — not grouped by trading day.
- **Calendar page** (separate IMP) uses futures trading-day boundary; streaks **must not** be conflated with calendar day keys without a product decision (out of scope).

Cross-timezone: journal/posting keys follow the user’s browser local timezone at render/compute time.

---

## 3. Account and activity eligibility

- Streaks consume **full analytics trade history** from `appDataCache` (`ensureAnalyticsTradesHistory`) — same pool as dashboard analytics (account scoping follows existing cache filters / trade rows, not reimplemented on page).
- No separate exclusion for backtest/copy in `userStreaksLogic`; any trade present in the analytics snapshot counts for journal/winning; posting uses public trades + social timestamps from RPC.
- **Pass 1 did not add** account filters — none existed on prior `/streaks` page.

---

## 4. Cross-surface integration

| Surface | Streak source |
|---------|----------------|
| `/streaks` | `useUserStreaks` snapshot |
| Dashboard streak cards | `calculateStreaks` in `useDashboardAnalytics` |
| Achievements milestones | `useUserStreaks` → `milestoneSignals` |
| Profile (web) | Not audited in depth this IMP |

Single cache owner for habit/winning snapshot: **`userStreaksCache`** — no new store introduced.

---

## 5. Mutation reconciliation (unchanged)

Trade create/edit/delete/import → `appDataCache` refresh → `invalidateUserStreaksCache` → `useUserStreaks` effect reloads via `ensureUserStreaksLoaded`. Post/reel creation explicitly invalidates streaks cache in existing composers.

---

## 6. Layout (Pass 1)

| Layer | Decision |
|-------|----------|
| Scope | `[data-tt-streaks-v2]` + `streaksV2Canvas.css` |
| Container | `AUTH_PAGE_CONTAINER_CLASS` |
| Header | Compact toolbar; shell owns desktop title (`lg:sr-only` H1) |
| Desktop | Two-column: **Journal** primary left; **Posting** + **Winning** stacked right |
| Summary | Four compact overview stats (journal current/longest, wins current/longest) |
| Mobile | Single column stack; overview 2×2 grid |
| Appearance | Semantic Light/Dark; TradeTraxs OG gradient page background |
| Omitted by design | No invented calendar, sharing, or loss card |

Copy emphasizes **journaling consistency**; does not encourage extra trades for streaks.

---

## 7. Files delivered

| Path | Role |
|------|------|
| `app/streaks/page.tsx` | Thin entry |
| `app/streaks/layout.tsx` | V2 canvas CSS import |
| `app/components/streaks/StreaksPageContent.tsx` | Page logic + layout |
| `app/components/streaks/streaksV2Canvas.css` | Semantic tokens |
| `app/components/streaks/StreakCard.tsx` | Card markup → V2 classes (scoped under parent) |

**Unchanged (protected):** `lib/userStreaksLogic.ts`, `lib/userStreaksCache.ts`, `lib/useUserStreaks.ts`, `user_streak_milestone_bundle` RPC, RLS, native iOS.

**Removed from route:** `analyticsDesktopTheme.css`, `tt-phase3-dark` full-page gradient, legacy glass card Tailwind on page shell.

---

## 8. State ownership

- **Source of truth:** `userStreaksCache` per user; trades from `appDataCache`; posting timestamps from RPC/legacy.
- Hook: `useUserStreaks` subscribes to streak + trade caches.
- No page-local persistence; no polling added.

---

## 9. Performance

- Reuses existing single-flight `ensureUserStreaksLoaded`.
- No refetch on appearance or resize.
- Calendar navigation N/A (no calendar on page).

---

## 10. Verification

| Check | Result |
|-------|--------|
| `lib/userStreaksLogic.test.ts` | **Pass** (6 tests) |
| ESLint `app/streaks`, `app/components/streaks` | **Pass** |
| `tsc` (project) | **Fail** — unrelated `PsychologyCoachChat.tsx:274` (not modified) |
| `npm run build` | **Not run** (blocked by same TS error) |
| Browser RTV (Light/Dark/OG, 1440/390, sidebar) | **Not run** |
| Cross-platform numeric RTV | **Not run** |

---

## 11. Pass 2 / Pass 3 backlog

| ID | Item |
|----|------|
| P2-STR-001 | Browser RTV: empty/populated, loading, three appearances, sidebar states |
| P2-STR-002 | Optional loss streak card if product aligns with iOS profile stats |
| P2-STR-003 | Link/CTA to Achievements milestones without duplicating grid |
| P3-STR-001 | Align dashboard streak chip with `useUserStreaks` winning semantics **or** document intentional split |
| P3-STR-002 | Activity calendar only if product + data contract approved |
| P3-STR-003 | Numeric RTV vs iOS for win streak on shared accounts |

---

## 12. Protected-path confirmation

No changes to native iOS, Supabase schemas/migrations/RLS, RPC contracts, shared streak definitions in `userStreaksLogic`, billing, or feature flags.

**Psychology Coach build blocker:** pre-existing TS2367 — documented only.

**Stop for product owner review.** No commit, push, or deploy per package instructions.