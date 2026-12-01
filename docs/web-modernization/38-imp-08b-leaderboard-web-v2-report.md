# IMP-08B — Leaderboard Web V2 (Pass 1)

**Status:** Implemented — verification pending (PO visual review)  
**Date:** 2025-12-01  
**Authority:** Native iOS Leaderboards V1.1 (`LeaderboardScreenView`, `LeaderboardScreenViewModel`, `LeaderboardPresentation`)

---

## 1. Native functionality inventory (shipped V1.1)

| Control / surface | Native | Web (post-IMP) |
|-------------------|--------|----------------|
| Timeframes | Today, Week, Month, Year, All Time | Same via `rpc_v1_leaderboard_bootstrap` |
| Categories | PnL, Win Rate, PF, Expectancy, RR, Payouts, Win Streak, Profit %, Followers, Consistency | Payouts **not** in web RPC category enum (unchanged) |
| Audience | All, Friends, Following | Same |
| Account type (legacy path) | N/A (server rankings) | Live / Funded / Eval / All via legacy BFF when not on bootstrap |
| Podium top 3 | 2–1–3 layout, gold/silver/bronze badges | **Desktop podium** added; mobile pre-existing |
| List after podium | Ranks 4+ | **Desktop** list excludes top 3 |
| Pinned “You” bar | Rank &gt; 6 or off-screen viewer | Compact summary + pin strip (rank &gt; 6) |
| Follow / unfollow on rows | Yes | **Deferred** — no row actions on web |
| Curve chart mode | `rpc_v1_leaderboard_curve` + toggle | **Partial** — legacy P&amp;L sidecar chart only (existing web) |
| Verified badge | Yes | **Deferred** — bootstrap row has no verified flag in web decode |
| Trend indicators | Category-specific | **Deferred** |
| Pagination | Bootstrap cursor | Preserved `Load more` |
| Pull to refresh | Yes | `NativeIosPullToRefresh` preserved |

---

## 2. Existing web gaps (pre-IMP)

| Gap | Severity |
|-----|----------|
| Legacy gradient / glass page shell | Presentation |
| No desktop podium | Hierarchy |
| Full table duplicated ranks 1–3 | Hierarchy |
| Misleading “# in loaded rankings” personal rank | Correctness |
| No stale-response guard on filter churn | Hydration |
| Hardcoded select / pill colors (Light Mode) | Appearance |
| Large three-column stats panel (non-native hierarchy) | Layout |

---

## 3. Functionality parity achieved (Pass 1)

| Area | Result |
|------|--------|
| Bootstrap rankings (all accounts, RPC timeframes) | Unchanged data path |
| Category + audience filters | Preserved |
| Legacy window rankings (90D / Custom + account filters) | Preserved |
| Community P&amp;L chart sidecar | Preserved when eligible |
| Profile navigation from rows / podium | Preserved |
| Pagination rank continuity | Server-ordered rows + index rank (unchanged contract) |
| Personal rank | Only when viewer present in loaded ranked set; legacy `yourRank` from BFF when in legacy mode |
| Demo mode | Preserved |

---

## 4. Desktop layout

- `[data-tt-leaderboard-v2]` semantic canvas; inner max-width **1600px**.
- Compact toolbar: timeframe chips, category + account selects, audience pills.
- Podium (2–1–3) then rankings table (ranks 4+).
- Personal summary strip above chart / table when applicable.
- P&amp;L community chart in nested panel when `leaderboardChartEligible`.
- Shell sidebar / top bar untouched.

---

## 5. Mobile presentation

- `MobileWebLeaderboardFilters` + `MobileWebLeaderboardSurface` retained (podium + list split).
- Parent `data-tt-leaderboard-v2` applies token overrides where `--tt-*` already used.

---

## 6. Ranking definitions and eligibility

| Topic | Source |
|-------|--------|
| Bootstrap sort | `rpc_v1_leaderboard_bootstrap` — **not modified** |
| Legacy ranked window | `/api/leaderboard/trades` + aggregates — **not modified** |
| Bootstrap vs legacy switch | `usesLeaderboardBootstrapRankings` (RPC timeframe + all accounts) — unchanged |
| Rank on page | Array index + 1 across loaded pages — **not** client re-sort |
| Personal rank | No fabrication when viewer not in loaded rows (removed misleading copy) |

**Numerical parity:** Not claimed — requires authenticated RTV against native fixtures.

---

## 7. Podium presentation

- `LeaderboardV2Podium` — desktop only; 29% / 42% / 29% columns; restrained medal badges; primary metric + secondary stat; profile links.

---

## 8. Personal ranking presentation

- `LeaderboardV2PersonalSummary` — inline card when rank ≤ 6; pinned strip when rank &gt; 6 (RPC mode); legacy global rank when BFF supplies `yourRank`.

---

## 9. Profile navigation and social interactions

- Avatar, display name, username, profile `Link` on podium and table — reused `ProfileAvatarImg` + `profilePath`.
- Follow actions: **not implemented** (native has follow; web leaderboard never had row follow — defer IMP-09+).

---

## 10. Privacy protection

- No changes to RPC, RLS, or trade visibility.
- Statistics rendered from existing bootstrap / legacy payloads only.

---

## 11. Backend and data-loading limitations

| Item | Notes |
|------|-------|
| `leaderboard` Backend V2 flag | Web bootstrap RPC remains **ungated** (pre-existing) |
| `rpc_v1_leaderboard_curve` | Not wired on web |
| Payouts category | iOS-only in native enum |
| Viewer rank off first page | Native can pin from full entry set; web only when viewer row loaded |

---

## 12. Initial hydration and navigation

- `loadGenerationRef` ignores stale bootstrap/legacy responses after rapid filter changes.
- `useEffect` → `loadData` on filter deps (unchanged); no auth gate added for `all` audience (friends/following still require sign-in).
- `app/leaderboard/loading.tsx` added for route transition skeleton.

**Authenticated runtime RTV:** Not performed in this session.

---

## 13. Shared components reused

| Component | Origin |
|-----------|--------|
| `ProfileAvatarImg` | Social / explore |
| `EmptyState` | UI kit |
| `CustomSelect` | Global (V2 trigger classes via CSS) |
| `MobileWebLeaderboard*` | Pre-existing mobile |

**New:** `LeaderboardV2Toolbar`, `LeaderboardV2Podium`, `LeaderboardV2PersonalSummary`, `LeaderboardV2RankingsTable`, `leaderboardV2Canvas.css`.

---

## 14. Appearance corrections

- Removed `analyticsDesktopTheme` gradient shell on `/leaderboard`.
- Semantic `--tt-*` panels, borders, chips, table hover, light-mode surfaces via scoped CSS.
- Legacy Tailwind white/blue utilities neutralized under `[data-tt-leaderboard-v2]`.

---

## 15. Tests and production build

| Check | Result |
|-------|--------|
| `lib/leaderboardPresentation.test.ts` (vitest) | **Pass** (3 tests — podium/list/pin helpers) |
| `npm run build` | **Fail** — pre-existing TS error in `PsychologyCoachChat.tsx` (unrelated to IMP-08B) |
| ESLint touched files | No IDE lint errors on page/components |

---

## 16. Authenticated runtime verification

**Not performed** — PO browser pass requested at stop point.

---

## 17. Numerical parity verification

**Not performed** — bootstrap vs iOS RTV outstanding.

---

## 18. Remaining limitations (Pass 2+)

- Row follow + verified badges + trend arrows
- Native curve mode / `rpc_v1_leaderboard_curve`
- Payouts ranking category (if RPC adds web decode)
- Light/mobile filter chips hardcoded fallbacks in `MobileWebLeaderboardFilters`
- Personal rank when viewer ranked but not yet loaded (native `makeViewerRowIfMissing`)

---

## 19. Lessons learned

- Podium/list split should be a **shared presentation helper** (now in `leaderboardPresentation.ts`) — reusable for Explore weekly performers.
- Remove “loaded page rank” UX before any global rank claim.
- Stale-generation guard is cheap insurance on filter-heavy social pages (Explore/messages pattern).

---

## 20. Protected-path confirmation

**No changes** to: `native-ios/`, `supabase/`, RPCs, feature flags, ranking algorithms, shell layout, or unrelated IMP packages.

**Touched (allowed):** `app/leaderboard/*`, `app/components/leaderboard/*`, `app/components/mobile/leaderboard/*` (inheritance only), `lib/leaderboardPresentation.ts`, docs/web-modernization.

---

## Retrospective — preventative measures

| Measure | Outcome |
|---------|---------|
| Scoped `[data-tt-*-v2]` CSS | Applied |
| Stale fetch generation | Added |
| No fabricated personal rank | Fixed |
| Server rank contract preserved | Yes |
| Playbook hydration lesson (Prop Firm) | Partial — generation guard only; no auth-ready gate needed for default `all` audience |

**Playbook addition (recommended):** Leaderboard pages must split podium vs table rows via shared helper; never show page-index rank as global rank.

**Refinement backlog:** Mobile filter V2 chip migration; curve RPC parity; follow on rows; verified badges.