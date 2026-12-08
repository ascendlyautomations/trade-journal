# P3 — Trades page empty-state flicker (web)

**Worktree:** `trade-journal-phase3` · **Status:** reopened and revised (not pushed)

## Why the first fix did not stop the glitching

The first pass treated the bug as “empty = no cache” and added a global `hasSettledLoad` plus stable `fetchPage` field deps. That was necessary but **not sufficient**:

1. **Loading was still tied to `tradesLoading` (any in-flight fetch).**  
   Every refetch set `loading: true` in the page shell. Mobile web (`MobileWebTradesSurface`) renders a skeleton whenever `loading` is true, **without** the settled-empty guard. Any refetch loop or background fetch produced visible skeleton ⟷ empty oscillation.

2. **The fetch effect still cleared rows and re-entered loading on restarts.**  
   `fetchPage` remained in the effect dependency list initially; `advancedFilters` object identity and repeated effect runs could retrigger loads. Each run called `setRows([])` before the RPC returned, so list/stats flickered even when the skeleton helper said “no skeleton.”

3. **Empty V2 results were not persisted.**  
   `loadTradesListBootstrapV2` only dedupes in-flight calls. Returning to the same empty date range re-hit the network and walked through loading again.

4. **`hasAnyTrades={trades.length > 0}`**  
   For a filtered-empty scope, `hasAnyTrades` was false, so mobile toggled between skeleton and the “No trades yet” empty branch during loading — amplifying the glitch.

## Remaining root cause (revised)

The page conflated **“request in flight”** with **“initial load for this query key.”**  
Without per-query settled state, session cache for empty arrays, and `initialLoading` wired through the shell, repeated fetches for the same empty filter kept flipping UI state.

## Architectural fix (second pass)

| Area | Change |
|------|--------|
| `lib/trades/tradesListV2SessionCache.ts` | Session cache per `queryKey`, including **empty** `rows: []` |
| `lib/trades/tradesListV2LoadLifecycle.ts` | `settledQueryKey` semantics; `initialLoading` only when active key ≠ settled key |
| `lib/trades/useTradesListV2.ts` | Hydrate from cache on query change; no blind `setRows([])` when cache hit; stable `fetchPageRef`; subscribe to invalidation epoch |
| `lib/trades/tradesListV2Invalidation.ts` | Sync cache clear + `useSyncExternalStore` subscribers |
| `lib/trades/tradesListV2Query.ts` | `tradesListV2AdvancedFiltersKey` for stable filter identity |
| `lib/trades/tradesPageLoadingState.ts` | Skeleton gate uses **`tradesInitialLoading`** only; journal hint for empty copy |
| `app/(app)/trades/page.tsx` | `v2InitialLoading` → page `loading`; `hasAnyTrades` from journal window cache hint |

### Lifecycle (after)

| State | UI |
|-------|-----|
| First load for query key | Skeleton (initial only) |
| Loaded empty `[]` | Stable empty state; header/filters mounted |
| Background refresh same key | No skeleton; optional in-flight fetch |
| Query key change (no cache) | One initial skeleton, then settled |
| Query key change (cache hit) | Instant hydrate (including empty), background refresh without skeleton |

## Modified files

- `lib/trades/useTradesListV2.ts`
- `lib/trades/tradesListV2SessionCache.ts` (new)
- `lib/trades/tradesListV2LoadLifecycle.ts` (new)
- `lib/trades/tradesListV2Invalidation.ts`
- `lib/trades/tradesListV2Query.ts`
- `lib/trades/tradesPageLoadingState.ts`
- `lib/trades/tradesPageLoadingState.test.ts`
- `app/(app)/trades/page.tsx`
- This report

## Before / after request behavior

| Behavior | Before (first fix) | After (second pass) |
|----------|-------------------|---------------------|
| Same empty date range re-selected | Refetch + `loading` true → mobile skeleton flicker | Cache hit `[]`, `initialLoading` false |
| Spurious effect re-run | `setRows([])`, `loading` toggles | Cache hydrates; settled key unchanged |
| Background invalidation | Unscoped | Clears user cache + background refetch without skeleton |

## Verification

| Automated | Result |
|-----------|--------|
| `lib/trades/tradesPageLoadingState.test.ts` | Pass (initial loading, empty cache, filter key stability) |
| `npm run build` | Pass |

**Manual (required):** Hard-refresh `/trades` in your authenticated browser. Pick a date range with **zero** trades; confirm no continuous skeleton/empty glitch and one bootstrap RPC per distinct filter in DevTools.

**Limitation:** Automated Playwright in this worktree did not reliably hydrate Supabase session for RPC tracing; visual confirmation in your live session remains authoritative.

## Not done

Push, deploy, DB, iOS, production changes.