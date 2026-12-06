# P2-003 Implementation Report — Trades List V2

**Status:** Implemented behind flags (defaults OFF). Staging verified.  
**Production credentials:** preserved in `.env.local.production-backup-20261204` (gitignored).

---

## 1. Environment isolation correction

| Check | Result |
|--------|--------|
| Active `.env.local` Supabase URL | `vasclfbyzwlhngbiwiaq` |
| `TRADETRAXS_BLOCK_PRODUCTION_SUPABASE=1` | **Set** |
| `NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF` | **Set** |
| Production URL in active env | **Absent** |
| `staging:p2-001-closure` | **Pass** (`ok: true`) |
| Production backup | `.env.local.production-backup-20261204` |
| Integrations | Tradovate trace flags removed from active env; LiveKit/Stripe test keys retained from backup |

---

## 2. Trades architecture before / after

| Before | After (flags ON, eligible filters) |
|--------|-----------------------------------|
| `useCachedTrades({ fullHistory: true })` | `useTradesListV2` → `rpc_v1_trades_list_bootstrap_v2` |
| Client sort/filter on full journal | Server-side filters + cursor pages (40/page) |
| `buildTradesPageDisplayPipeline` | RPC args from `tradesListV2Query.ts`; grouping only via `groupTradesForTradesPageDisplay` |

**Legacy fallback** when: chart drilldown, copy-group filters, trading-day `selectedDate`, picture-only, hold-duration bucket, concurrent symbol+strategy advanced filters, or flags OFF.

**V1 overload:** `rpc_v1_trades_list_bootstrap` without args **fails on staging** (PostgREST ambiguity). Web uses **V2 only**.

---

## 3. RPCs reused

- `rpc_v1_trades_list_bootstrap_v2` — full arg map aligned with iOS `TradesListRpcArguments`
- Trade detail hydration unchanged: `rpc_v1_trade_owner_read` via `lib/tradeOwnerRead.ts`

Native: `TradesListBootstrapLoader` + `TradesListRpcBootstrapV2Repository` (`limit: 40`).

---

## 4. Pagination and filtering

- **Page size:** 40 (native default, max 100 in SQL)
- **Cursor:** opaque `next_cursor` from RPC; dedupe on merge; generation guard on filter change
- **Server:** account, search, sort, created range, result, direction, visibility, account_mode, session
- **Client fallback:** copy groups, drilldown, picture-only, hold buckets, dual symbol+strategy fields

---

## 5. Mutation and cache

- `invalidateTradesCache` → `invalidateBackendV2AnalyticsCaches` → `bumpTradesListV2Invalidation`
- Delete/save on trades page calls `v2Refresh()` when V2 active
- No duplicate realtime; no second authoritative store

---

## 6. Financial / functional verification (`staging:p2-003-verify`)

| Check | Result |
|--------|--------|
| Unique trade IDs (all pages) | **87** |
| MF1-01 P&L | **250.5** |
| Duplicate IDs across pages | **None** |
| P2-002 MF anchors | Still pass via `staging:p2-002-verify` |

---

## 7. Performance (staging RPC probe, primary Pro, default filters)

| Path | Initial requests | Payload | Time |
|------|------------------|---------|------|
| Legacy `/trades` | 1× full journal SELECT | Large (all rows) | dominated by REST |
| V2 page 1 | 1× RPC | ~25KB (verify page 1 share of 74KB/3 pages) | ~120ms/page |
| V2 full 87 trades | 3 pages | **74,208 bytes** total | **350ms** RPC total |

---

## 8. Remaining `fullHistory` / `analyticsHistory` consumers

| Consumer | Mode | Follow-up |
|----------|------|-----------|
| `/trades` | V2 when eligible | **Done** |
| Dashboard (copy/custom filters) | `analyticsHistory` | P2-002 fallback |
| Calendar year view / copy filters | `analyticsHistory` or legacy | Bounded RPC or calendar year RPC |
| Scorecard | `analyticsHistory` | Analytics V3 or scorecard RPC |
| Analyst page | `fullHistory` | **B** bounded list or AI scope RPC |
| Create withdrawal flow | `fullHistory` | **B** windowed fetch |
| Trade detail comparisons | owner read RPCs | OK |
| Profile statistics / export | various REST | **D** package P2-004+ |

---

## 9. Forward migration 15

`rpc_v1_trades_list_bootstrap_v2` **present on staging** — no new migration applied.

---

## 10. Integrated verification

| Command | Result |
|---------|--------|
| `staging:p2-001-closure` | Pass |
| `staging:p2-002-verify` | Pass |
| `staging:p2-003-verify` | Pass |
| `npx tsc --noEmit` | Pass |
| `npm run test:wp000d-isolation` | 23 pass |
| `npm run test:analytics-phase1b` | Pass (incl. trades eligibility) |
| `npm run build` | Pass (staging env) |

---

## 11. Preview flag activation (local / preview only)

```bash
NEXT_PUBLIC_BACKEND_V2_TRADES_LIST=1
NEXT_PUBLIC_BACKEND_V2_TRADE_JOURNAL_SUMMARY_V2=1
# Integrated with P2-001/002:
NEXT_PUBLIC_BACKEND_V2_SESSION=1
NEXT_PUBLIC_BACKEND_V2_DASHBOARD_ANALYTICS_V3=1
NEXT_PUBLIC_BACKEND_V2_CALENDAR_ANALYTICS_V2=1
```

Rollback: set flags to `0`; `/trades` restores `fullHistory`.

---

## 12. Recommended next package — **P2-004**

1. Calendar **year** view + copy-trading via RPC or documented legacy bounds  
2. Dashboard copy-trading / custom range without `analyticsHistory`  
3. Scorecard + Analyst `fullHistory` retirement  
4. `rpc_v1_trades_list_bootstrap` overload wrapper (optional DBA approval only — do not remove legacy overloads)

---

## Key modules

- `lib/trades/useTradesListV2.ts`
- `lib/trades/tradesListV2Query.ts`
- `lib/backendV2/tradesListBootstrapV2Repository.ts`
- `app/(app)/trades/page.tsx`
- `supabase/staging/scripts/p2-003-verify.mjs`