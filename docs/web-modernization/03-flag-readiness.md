# Audit 03 — Backend V2 & Analytics Flag Readiness

**Date:** 2025-11-30  
**No flags were enabled or disabled during this audit.**

Sources: `lib/backendV2/flags.ts`, `native-ios/.../BackendV2FeatureFlags.swift`, repository grep, phase docs under `docs/backend-v2/`.

---

## Readiness classes

| Class | Meaning |
|-------|---------|
| **Ready for controlled testing** | Repository + cache + UI consumer exist; main risk is duplication or RTV |
| **Minor wiring** | Flip flag + small page hook; contracts exist |
| **Significant implementation** | UI must be built or rewired to consume RPC payload |
| **Blocked — web** | Missing decoder, page, or ownership cleanup |
| **Blocked — shared backend** | Would require RPC/BFF/RLS change (out of scope) |
| **Unknown — RTV** | Needs runtime network proof |

---

## Web `BackendV2FlagKey` flags

### `session` (default OFF web / ON iOS Release)

| Question | Finding (**verified** unless noted) |
|----------|-------------------------------------|
| Why OFF? | Phase 2 default; `PHASE2_SESSION_BOOTSTRAP.md` — gradual cutover |
| Implementation complete? | `sessionBootstrapRepository.ts`, `sessionBootstrapCache.ts`, appliers in `UserProfileProvider` partial |
| UI consumes RPC? | Navbar badges, tab bar, `dataPrefetch` skip logic when ON |
| Contracts | `lib/backendV2/contracts.ts` + contract tests |
| Legacy parallel? | Profile `select` still runs in `UserProfileProvider`; notification prefs warmed when session OFF |
| Duplicate risk | **Medium** — session ON should own following, badges, prefs; RTV duplicate `session_bootstrap` calls |
| Mobile/desktop | Same hooks |
| Mutations | Sign-out invalidates caches (**verified** provider) |
| Fallback | REST profile + `messageUnread` RPCs |
| **Readiness** | **Ready for controlled testing** — enable in staging with `PHASE5_2` duplicate audit checklist |

**Before enable:** Confirm navbar does not call `get_conversation_unread_counts` when session warm (`PHASE4_75_OWNERSHIP_CLEANUP.md`).

---

### `dashboard` (OFF web / ON iOS)

| Question | Finding |
|----------|---------|
| Why OFF? | Phase 3; dashboard still derives charts client-side (`PHASE4_75` ownership map) |
| Complete? | `dashboardBootstrapRepository.ts`, `dashboardBootstrapCache.ts`, `readDashboardBootstrapCache` on dashboard page |
| UI consumes? | **Partial** — cache read for meta; **charts still use trade cache**, not bootstrap analytics |
| Legacy parallel? | **Yes** — `ensureTradesLoaded` / `ensureAccountsLoaded` always run when dashboard OFF |
| Duplicate risk | **High** if ON without disabling parallel trade REST warm (`dataPrefetch.ts` already prefers bootstrap when ON) |
| **Readiness** | **Minor wiring** for accounts/trades window; **Significant** if goal is iOS dashboard bootstrap parity without Analytics V3 |

**Before enable:** Do not expect chart parity; pair with Analytics V3 pack for semantics.

---

### `dashboardAnalyticsV3` (iOS-only flag — no web key)

| Question | Finding |
|----------|---------|
| Web equivalent | **None** — must add env/flag or piggyback on analytics module |
| iOS | ON in `productionShippedFlags`; drives `AnalyticsDashboardBootstrapRepository.swift` |
| Web RPC callers | **None** in `app/` or `lib/` loaders |
| Contracts | Documented; types in `database.types.ts` as Json; **no** `lib/analytics/*Bootstrap*.ts` decoder |
| **Readiness** | **Significant implementation** — new loader + replace `DashboardCharts` data source |

**Blocked by:** Missing web presentation layer consuming V3 JSON (**not** blocked on SQL — RPC exists repo-verified).

---

### `calendarAnalyticsV2` (iOS-only flag)

| iOS | ON in `productionShippedFlags`; `CalendarViewModel.swift` |
| Web | `calendar/page.tsx` filters `useCachedTrades`; mobile components for layout only |
| RPC | `rpc_v1_analytics_daily_range_bootstrap` unused on web |
| **Readiness** | **Significant implementation** |

---

### `feed` (ON both)

| Question | Finding |
|----------|---------|
| Active path | `feedBootstrapRepository.ts` when ON |
| UI | `feed/page.tsx` gates on `feed` + sometimes `session` |
| Fallback | Legacy multi-query feed load |
| Duplicate | Compare telemetry in repo; RTV duplicate on cold feed |
| **Readiness** | **Ready for controlled testing** (already ON default) |

---

### `feedRotatingRank` (OFF web / ON iOS)

| Question | Finding |
|----------|---------|
| Activates | `rpc_v2_feed_bootstrap` path in `feedBootstrapRepository.ts` |
| UI | Feed page checks flag; impressions may interact (`feedImpressionRecorder.ts`) |
| Fallback | v1 feed bootstrap |
| **Readiness** | **Ready for controlled testing** — wiring exists; RTV ranking parity |

---

### `messages` (ON both)

| Active | `messagingBootstrapRepository.ts` → inbox in `MessagesShell.tsx` |
| Fallback | v1 messaging bootstrap constant |
| **Readiness** | **Ready for controlled testing** |

---

### `messageThreads` (OFF web / ON iOS)

| Activates | `conversationThreadBootstrapRepository.ts` |
| UI | `messages/[id]/page.tsx` skips legacy loaders when ON |
| Legacy parallel | mark-read, pagination REST still present in file when OFF |
| Duplicate | **High** when OFF (thread + inbox both fetch) |
| **Readiness** | **Ready for controlled testing** — highest ROI messaging flag |

---

### `rooms` (OFF web / ON iOS)

| Activates | `roomBootstrapRepository.ts` for community loads |
| UI | `community/page.tsx` early-return when ON |
| Legacy | Large inline queries + realtime in `community/page.tsx` |
| **Readiness** | **Minor wiring** + RTV community parity; file is monolith |

---

### `roomPresence` (OFF both shipped)

| Web | `roomRealtimePresence.ts` references flag |
| iOS | Not in `productionShippedFlags` |
| **Readiness** | **Unknown — RTV** |

---

### `profile` (OFF web / ON iOS)

| Activates | `profileBootstrapRepository.ts` |
| UI | `profile/[id]/page.tsx` branches |
| Tab RPCs | Separate tab fetchers still REST for trades when profile OFF |
| **Readiness** | **Minor wiring** for header/shell; **Significant** for full tab parity with iOS |

---

### `profileInsights` (OFF web / ON iOS)

| Activates | `profileInsights/bootstrapRepository.ts`, feed impressions coupling |
| UI | `ProfileInsightsPageClient.tsx`, profile headers |
| **Readiness** | **Ready for controlled testing** with env ON |

---

### `activity` (OFF web / ON iOS)

| Web repo | **No** `activityBootstrapRepository.ts` in `lib/backendV2/` (fixtures only) |
| UI | `notifications/page.tsx` direct table reads |
| **Readiness** | **Blocked — web** — add repository + swap notifications loader |

---

### `explore` (OFF web / ON iOS)

| Web | `exploreDiscover.ts` REST/RPC helpers, not explore bootstrap |
| **Readiness** | **Blocked — web** — add `exploreBootstrapRepository` consumer on `explore/page.tsx` |

---

### `leaderboard` (OFF web flag / ON iOS)

| Web | Calls `rpc_v1_leaderboard_bootstrap` **without** flag (`leaderboardBootstrap.ts`) |
| iOS | Flag-gated bootstrap + `rpc_v1_leaderboard_curve` (**iOS only**, **verified** versioning) |
| **Readiness** | **Partial** — wire flag for consistency; add curve RPC for full parity |

---

### `calendar` (OFF web / ON iOS)

| Web bootstrap repo | **Missing** |
| **Readiness** | **Blocked — web** OR use analytics V2 range RPC instead of `calendar_bootstrap` |

---

### `tradeDetail` (OFF both shipped)

| **Readiness** | **Significant implementation** — `tradeOwnerRead` partial |

---

### `settings` (OFF both)

| **Readiness** | **Blocked — web** long-term; settings monolith |

---

### `propFirm` (OFF web / ON iOS)

| Repo | `propFirmBootstrapRepository.ts` + tests |
| UI | `analytics/propfirm/page.tsx` checks `isBackendV2Enabled("propFirm")` |
| **Readiness** | **Ready for controlled testing** |

---

### `tradesList` / `tradeJournalSummaryV2` / `profileTradesSummaryV2` (iOS-only)

| Web | No flags; `ensureTradesLoaded` REST |
| **Readiness** | **Significant implementation** — add flags or unified `tradesList` repository |

---

### `gettingStarted` (iOS flag ON / web unflagged)

| Web | Always calls `rpc_v1_getting_started_signals`; merges local overrides from trade cache |
| **Readiness** | **Active**; optional flag for parity with iOS gating only |

---

### iOS analytics flags without web keys

| Flag | iOS | Web readiness |
|------|-----|---------------|
| `dashboardAnalyticsGRDB` | ON | N/A browser |
| `calendarAnalyticsGRDB` | ON | N/A |
| `profileAnalyticsV2` / `Shadow` / `GRDB` | DEBUG+ | **Significant** — decode `profile_analytics_bootstrap_v2` |
| `analyticsRealtime` | DEBUG | **Blocked — web** unless RealtimeHub equivalent |
| `analyticsRevisionRepair` | ON | **Significant** — call `rpc_v1_analytics_revision` on lifecycle |
| `viewerSyncState` | ON | **Blocked — web** — no coordinator |

---

## Flag enablement order (suggested, not mandatory)

1. `session` + duplicate audit (`PHASE5_2`)  
2. `messageThreads`  
3. `feedRotatingRank` (already wired)  
4. `dashboard` (data window only)  
5. **Analytics module** (not a single flag) before expecting KPI parity  
6. `propFirm`, `profile`, `profileInsights`  
7. `rooms`  
8. `activity`, `explore` (after repositories)  

---

## Rollback strategy (all flags)

Per `docs/backend-v2/ARCHITECTURE.md`: set env `NEXT_PUBLIC_BACKEND_V2_*=0` or localStorage `backendV2.* = "0"`; reload. Dual REST paths remain (**verified** in repositories).