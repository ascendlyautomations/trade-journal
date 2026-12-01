# Audit 04 — Runtime Verification Resolution

**Date:** 2025-11-30  
Resolves RTV items from Audits 01–03 and adds Audit 04 verification IDs.

**Status key:** ✅ Verified working/issue (source or measured) · ⚠ Partially verified · 🚫 Blocked · 🔬 Needs controlled flag test · 📋 Contract-only

---

## Audit 03 RTV items (RTV-01 – RTV-15)

| ID | Topic | Audit 04 status | Evidence |
|----|--------|-----------------|----------|
| RTV-01 | Effective web feature flags in deployment | 🚫 Blocked | Shell env unset; prod/localStorage not inspected (no browser session) |
| RTV-02 | RPC availability (V3, calendar, trades v2) | ⚠ Partial | `lib/database.types.ts` + migrations repo-verified; live `benchmark-rpc-bootstrap.mjs` blocked (no JWT) |
| RTV-03 | Cold load request count | ⚠ Partial | HAR 10 archival only (`PHASE_D_WEB_LOADING.md`); not re-captured |
| RTV-04 | Duplicate bootstrap on back-nav | ⚠ Partial | `dataPrefetch` single-flight + cache reads (**source**); navigation not HAR-tested |
| RTV-05 | Dashboard KPI parity iOS vs web | 📋 | No numeric comparison; **Verified issue** by design (web client aggregation) — Audit 02 P-01 |
| RTV-06 | Calendar month parity | 📋 | Same — client filter vs `analytics_daily_range` |
| RTV-07 | Profile Trade Summary V2 fields | ⚠ Partial | iOS ON (`profileTradesSummaryV2`); web no v2 caller — source only |
| RTV-08 | messageThreads mark-read | 🔬 | Repository exists; flag OFF default — needs staging flag ON |
| RTV-09 | feedRotatingRank order | 🔬 | v2 path in repo; flag OFF — needs staging |
| RTV-10 | Leaderboard + curve | ⚠ Partial | Web calls bootstrap RPC; iOS also `leaderboard_curve` — **not called on web** (source) |
| RTV-11 | fullHistory payload size | ✅ **Verified issue** (source) | `trades/page.tsx` `fullHistory: true` + `ensureFullTradesHistory` |
| RTV-12 | Mobile/desktop duplicate fetch | ⚠ Partial | Shared page hooks; dual viewport UI only (see baseline §2) |
| RTV-13 | Community rooms bootstrap | 🔬 | `rooms` OFF; community monolith — staging test |
| RTV-14 | Cross-platform billing | 🚫 | No test accounts in audit env |
| RTV-15 | RPC fallback semantics | ⚠ Partial | Dual paths in `*BootstrapRepository.ts`; failure not simulated |

---

## Feature flag runtime (Audit 04 extension)

| Flag | Source default (web) | Runtime observed | RPC path active when ON | Legacy parallel when OFF |
|------|----------------------|------------------|-------------------------|---------------------------|
| `feed` | ON | 🚫 | `feedBootstrapRepository` | Legacy feed queries in page |
| `messages` | ON | 🚫 | v2 messaging | v1 fallback on error |
| `messageThreads` | OFF | 🚫 | thread bootstrap | Full legacy thread loaders |
| `session` | OFF | 🚫 | session bootstrap | Profile REST + unread RPCs |
| `dashboard` | OFF | 🚫 | dashboard bootstrap | `ensureTradesLoaded` parallel |
| `feedRotatingRank` | OFF | 🚫 | v2 feed | v1 feed |
| `rooms` | OFF | 🚫 | room bootstrap | community inline REST |
| `propFirm` | OFF | 🚫 | prop firm bootstrap | legacy page path |

**Effective deployment flags** require browser `localStorage` / Vercel env — **manual:** DevTools → Application → Local Storage keys `backendV2.*`; Vercel `NEXT_PUBLIC_BACKEND_V2_*`.

### Controlled future test plan (no flags changed in Audit 04)

For each candidate flag (staging only):

1. Record HAR cold path before toggle.
2. Set single env var; rebuild if `NEXT_PUBLIC_*`; or localStorage + reload for client flags.
3. Accept if: RPC 200, single owner request per `PHASE4_75` map, UI populated, no duplicate legacy call (Network filter).
4. Rollback: env `=0` or remove localStorage key.

---

## Analytics runtime (Audit 04)

| Metric family | Web runtime measured? | iOS runtime measured? | Finding |
|---------------|----------------------|----------------------|---------|
| Dashboard P&L / win rate / equity | 🚫 | 🚫 | Web uses in-memory trades — **discrepancy expected** until V3 loader |
| Calendar daily P&L | 🚫 | 🚫 | Client sum vs `trade_daily_stats` path |
| R:R targeted vs realized | 🚫 | 📋 contract | `lib/tradeRr.ts` vs SQL summaries — RTV |
| Account / copy filters | 🚫 | Source iOS ViewModels | Web client filters |
| Prop firm / leaderboard / scorecard | 🚫 | — | Bundle C/J in Audit 03 |

**SQL reference (not web UI):** `trade_daily_stats` ~0.22ms vs raw range ~20ms at ~730 trades (`PHASE2_PERFORMANCE_BASELINE.md`) — supports **RPC-first** for scale; web does not use this path today.

---

## Consolidated finding IDs (runtime)

| ID | Classification | Summary |
|----|----------------|---------|
| RF-001 | ✅ Verified issue | Trades `fullHistory` → unbounded owner rows (RTV-11) |
| RF-002 | ✅ Verified issue | Dashboard `analyticsHistory: true` expands full analytics projection |
| RF-003 | ⚠ Partial | Archived HAR: feed RPC multi-second; may differ post-migration |
| RF-004 | 🚫 Blocked | No live RPC latency in audit env |
| RF-005 | ✅ Verified (source) | Analytics V3 RPC never invoked in web UI |
| RF-006 | ⚠ Partial | Dual MobileWeb/Desktop branches mount; page-level fetch once |
| RF-007 | ⚠ Partial | `useScrollPageTopOnMount` resets scroll — may fight back-nav UX |
| RF-008 | ✅ Verified (source) | `warmAppDataCaches` on every auth; trades warm without dashboard flag |
| RF-009 | 🔬 | messageThreads / session / rooms — staging flag tests |
| RF-010 | ✅ Verified (source) | Community page scale (6.7k LOC) — high hydration risk |
| RF-011 | ⚠ Partial | LiveKit broadcast polling timers (`tradeRoomBroadcastStore.ts`) |
| RF-012 | 📋 | Leaderboard missing `rpc_v1_leaderboard_curve` on web |

---

## Manual verification playbook (for engineers)

### A. Session + request budget (15 min, staging, 1440×900)

1. `next build && next start` (production mode).
2. Log in staging user T1 (~50 trades).
3. DevTools Network → preserve log OFF → navigate `/dashboard`; export HAR.
4. Count: `rest/v1/trades`, `rest/v1/rpc`, `rest/v1/accounts`, websocket opens.
5. Repeat warm: dashboard → trades → dashboard; compare duplicate URLs.

### B. Mobile viewport (390×844)

Repeat A on messages thread and feed clips; confirm tab bar hide does not duplicate messaging bootstrap.

### C. RPC benchmarks (terminal, no browser)

```bash
export SUPABASE_URL="<staging>"
export SUPABASE_ANON_KEY="<staging anon>"
export BENCHMARK_USER_JWT="<short-lived user jwt>"
node scripts/benchmark-rpc-bootstrap.mjs
node scripts/benchmark-feed-rpc.mjs
node scripts/benchmark-messaging-rpc.mjs
```

Do not commit JWT. Rotate after session.

### D. Analytics parity spot-check

Same account preset in iOS staging and web staging; compare dashboard P&L preset **7d** — document delta %; if >0.1% investigate before enabling V3 on web.

---

## Change log

| Date | Change |
|------|--------|
| 2025-11-30 | Initial resolution; browser RTV blocked |