# IMP-06A.5 — DM Trade Picker Permission Failure

**Status:** Fix implemented — **authenticated runtime verification required**  
**Date:** 2025-12-01  
**Builds on:** [44-imp-06a4](./44-imp-06a4-message-reaction-positioning-report.md)

## Root cause

| Finding | Detail |
|---------|--------|
| **Failing query** | `supabase.from("trades").select("*").eq("user_id", …)` at DM `useEffect` (~L2226) |
| **Error** | Postgres `42501` — **permission denied for table trades** for `authenticated` role |
| **Intentional** | Owner reads are routed through **`rpc_v1_trades_owner_rows`** / **`rpc_v1_trade_owner_read`** (`lib/tradeOwnerRead.ts`). Direct table `SELECT` is not the supported browser path (same class of failure as Prop Firm Analytics before RPC adoption). |
| **Why 06A.1 failed** | Cache-first + direct REST **re-fetch** still hit `public.trades`; cache empty on cold open → hard error and empty picker UI. |

## Fix

- **`lib/dmTradePicker.ts`** — `loadDmTradePickerRows()` calls `rpcTradesOwnerRows({ limit: 200 })`, filters backtests via `isBacktestTradeRow`, cache fallback only when RPC fails **and** cache has rows.
- **`app/(app)/messages/[id]/page.tsx`** — picker `useEffect` uses loader; distinguishes **error + empty** vs **error + stale cache**; logs `path: rpc_v1_trades_owner_rows` (not `table: trades`).
- **Room avatar 404** — inbox trade room rows passed raw `room-images/…` paths to `<img>` → browser requested `/messages/room-images/…`. **`normalizeMobileWebInboxTradeRoom`** now uses **`resolveStoredRoomImageUrl`** (same as Explore / dashboard).

## Native parity

iOS `ConversationViewModel.loadTradePickerIfNeeded` uses **`TradeRepository.trades(ownedBy:…)`** (repository layer), not raw SQL on `trades` from the client.

## Working web pattern

- **Trades page:** `useCachedTrades` → `ensureTradesLoaded` → **`rpcTradesOwnerRows`**
- **Dashboard bootstrap:** `dashboardBootstrapRepository` → RPC
- **DM picker (now):** `loadDmTradePickerRows` → RPC

## Read-only inventory — direct `from("trades")` in browser (potentially affected)

| Call site | Area |
|-----------|------|
| `app/(app)/messages/[id]/page.tsx` | **Fixed** → RPC |
| `app/components/comments/CommentTradeAttachPicker.tsx` | Comments attach |
| `app/community/page.tsx` | Trade Rooms send-trade picker |
| `app/(app)/analytics/propfirm/page.tsx` | Prop Firm (known 42501 history) |
| `app/components/InputTradeForm.tsx` | Mutations / owner reads (mixed) |
| `app/review/page.tsx` | Uses `rpcTradesOwnerRows` (OK) |
| `lib/sharedTradeRead.ts` | Shared embed reads |
| `app/trade/[id]/TradeDetailPageClient.tsx` | Detail |
| Others | Server routes, integrations, CSV — out of scope for this pass |

**No unrelated refactors** in this package.

## Database

**No** `GRANT SELECT ON public.trades TO authenticated` — restriction treated as intentional; RPC remains the contract.

## Tests

```bash
node --experimental-strip-types --test lib/dmTradePicker.contract.test.ts
```

## Verification matrix

| Check | Agent |
|-------|-------|
| Unit test above | **Run** |
| ESLint / tsc (touched paths) | **Run** |
| Authenticated: open picker, populate, send, reopen thread | **Not run — required before PO sign-off** |

## Preserved

Sharing eligibility, backtest filter, optimistic send + inbox patch (06A.1), compact trade cards, appearance (06A.2–06A.4), native iOS, RLS/RPC/migrations.

## Stop line

No commit, push, or deploy — **PO functional review**.