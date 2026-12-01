# Audit 04 — Performance Baseline

**Date:** 2025-11-30  
**Audit type:** Runtime measurement where safe; otherwise **documented blockers** + source-verified proxies.

---

## 1. Test environment (this audit)

| Item | Value |
|------|--------|
| Machine | Cursor agent sandbox (darwin) |
| Repository | `/Users/TradeTraxs/Developer/trade-journal` |
| Next.js | 16.x (`package.json`) |
| **Production build** | `npm run build` — **completed** (~35–38s wall time, 3 runs) |
| **Local runtime server** | **Not started** for HAR (no authenticated session in audit env) |
| `.env.local` | **Present** on disk — **not loaded** into benchmarks (avoid credential exposure) |
| `BENCHMARK_USER_JWT` | **Unset** in shell |
| `NEXT_PUBLIC_SUPABASE_URL` | **Unset** in shell |
| Playwright | Dependency in `package.json` — **no** `playwright.config` / test suite found |
| RPC micro-benchmarks | `scripts/benchmark-*.mjs` — **exit 1** without `SUPABASE_URL` + `BENCHMARK_USER_JWT` |

**Conclusion:** Browser navigation timings and RPC latency **were not measured live** in Audit 04. Baselines below combine **(A)** reproducible build metrics, **(B)** archived HAR study (`docs/backend-v2/PHASE_D_WEB_LOADING.md`), **(C)** SQL scale note (`docs/analytics/PHASE2_PERFORMANCE_BASELINE.md`), **(D)** source-backed request ownership.

---

## 2. Viewport testing status

| Viewport | Audit 04 automated | Manual procedure |
|----------|-------------------|------------------|
| 2560×1440, 1920×1080, 1440×900, 1366×768, 1024×768, 768×1024, 390×844, 360×800 | **Blocked** — no Playwright harness | Chrome DevTools → device toolbar → each size; repeat cold/warm nav at **1440×900** (primary) and **390×844** (mobile) |

**Source-verified viewport behavior (not runtime-measured):**

- Breakpoint **`md` = 768px** splits `MobileWebViewport` vs `DesktopWebViewport` (`app/components/mobile/MobileWebViewport.tsx`).
- Both branches **mount as React children**; CSS `hidden` / `md:hidden` only hides layout — **parent page hooks still run** (e.g. single `feed/page.tsx` ~3.8k LOC).
- Feed uses conditional **phone clips immersive** layout; data loaders are page-level, not viewport-gated (**verified** structure).

**Suspected (RTV-12):** Mobile vs desktop does not duplicate fetch paths by default; duplicate **UI trees** may still increase render cost on desktop when mobile-only subtrees mount error states (feed error branch mounts both viewports).

---

## 3. Build & bundle baseline (measured)

| Metric | Result | Notes |
|--------|--------|-------|
| `npm run build` success | **Yes** | Dynamic routes; no build failure |
| Build wall time | **~35–38s** | Machine-local; not CI |
| Per-route First Load JS table | **Not captured** | Next 16 build output in this env did not echo kB table to filtered `rg` — **RTV** re-run `npm run build > build.log` locally |
| Largest client modules (proxy) | **feed** ~3844 LOC, **community** ~6722, **messages/[id]** ~4809, **dashboard** ~1993, **settings** ~2444 | Correlates with hydration cost; not byte size |

---

## 4. Archived browser baseline (HAR 10 — not re-run)

From `docs/backend-v2/PHASE_D_WEB_LOADING.md` (**historical**, path: login → dashboard → trades → feed → messages):

| Metric | Value |
|--------|-------|
| Total requests | **126** |
| Transferred | **~1.22 MB** |
| Supabase REST data | **8** (+ OPTIONS) |
| Slow paths | Feed bootstrap **~8.58s**; reels-by-trade **~10.18s**; copy-trading groups **~5s**; messaging v2 **404** then v1 fallback |

**Treat as indicative, not current production.** Re-capture required after migrations and flag changes.

---

## 5. Screen baseline matrix (Audit 04)

**Columns:** Cold/warm nav = **Blocked** unless noted. Request model = source-verified from Audit 03.

| Screen | Cold nav (ms) | Warm nav | Primary data ready | RPC (typical) | REST (typical) | Dominant risk |
|--------|---------------|----------|-------------------|---------------|----------------|---------------|
| Login / session | Blocked | Blocked | Profile provider | session OFF | profiles | Serial gates |
| Dashboard | Blocked | Blocked | Trade cache paint | 0 V3 | trades window + **analyticsHistory** expansion | Client aggregation + history scale |
| Trades | Blocked | Blocked | Cache or full history | 0 list v2 | **fullHistory** journal | **Unbounded** `rpc_v1_trades_owner_rows` |
| Trade detail | Blocked | Blocked | trade_owner_read | 1+ | embeds | Moderate |
| Calendar | Blocked | Blocked | Cached trades filter | 0 calendar v2 | same cache | Wrong semantics + scale |
| Prop firm | Blocked | Blocked | bootstrap if flag | 0–1 prop_firm | charts | Flag OFF default |
| Psychology | Blocked | Blocked | BFF + pages | check-in RPC | — | Moderate |
| Scorecard | Blocked | Blocked | trades + check-ins | window RPC | trades cache | Shared cache |
| Feed | Blocked | HAR ~8.58s RPC | bootstrap | feed v1/v2 | stories, engagement | Large page + impressions |
| Profile | Blocked | Blocked | mixed | statistics RPC | tab REST | Partial bootstrap |
| Messages inbox | Blocked | HAR messaging | v2 messaging | v2 | realtime | v2 404 historical |
| DM thread | Blocked | Blocked | legacy if threads OFF | 0–1 thread | many | **messageThreads** OFF |
| Community / room | Blocked | Blocked | inline | room optional | **heavy** | Monolith page |
| Explore | Blocked | Blocked | REST helpers | 0 explore boot | explore_* RPC | — |
| Leaderboard | Blocked | Blocked | leaderboard RPC | 1 | — | Ungated; no curve |
| Notifications | Blocked | Blocked | table read | 0 activity | notifications | — |
| Settings | Blocked | Blocked | many sections | 0 | profiles + Stripe BFF | 2.4k LOC |
| Analyst / AI | Blocked | Blocked | BFF turns | 0 | `/api/ai/*` | — |
| Backtest | Blocked | Blocked | page-local | — | trades? | **RTV** |

---

## 6. Large-dataset behavior (source-verified)

| Dataset | Web behavior | Scales with full history? |
|---------|--------------|---------------------------|
| New user (0 trades) | Window fetch small | No |
| ~50 trades | Window + dashboard OK | Low |
| ~500 trades | `analyticsHistory` / dashboard loads analytics projection for **all** trades (`ensureAnalyticsTradesHistory`) | **Yes** |
| ~2,000+ trades | **Trades page** `fullHistory: true` → `ensureFullTradesHistory` → `rpc_v1_trades_owner_rows` (**unbounded**) | **Yes — P0 perf** |
| 10,000+ trades | Same paths — no pagination on journal list in web | **Yes — blocked from RTV without fixture** |

**iOS contrast (read-only):** `tradesList` / V2 summary RPCs paginate; disk cache soft TTLs (`native-ios/ARCHITECTURE.md` §11).

---

## 7. Dataset tiers for future RTV

Use **staging** accounts only (never production mutation):

| Tier | Trades | Purpose |
|------|--------|---------|
| T0 | 0 | Empty states |
| T1 | ~50 | Typical active |
| T2 | ~500 | Analytics history path |
| T3 | ~2,000 | Trades fullHistory stress |
| T4 | 10,000+ | Only if existing fixture account approved |

Scripts: `scripts/benchmark-rpc-bootstrap.mjs`, `benchmark-feed-rpc.mjs`, etc., with `BENCHMARK_USER_JWT` from staging login.

---

## 8. Re-measurement checklist (post-implementation)

1. HAR: login → dashboard → trades → calendar → feed → messages (cold + warm return).
2. Count Supabase RPC vs REST per screen (DevTools filter `rest/v1`).
3. Payload bytes for trades owner rows vs trades_list_v2.
4. Lighthouse on **1440×900** and **390×844** production build (`next start`).
5. Compare dashboard KPIs to iOS staging for same account (**RTV-05**).

---

## Change log

| Date | Change |
|------|--------|
| 2025-11-30 | Initial baseline; build measured; browser blocked |