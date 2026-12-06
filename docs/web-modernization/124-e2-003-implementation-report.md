# E2-003 — Backtesting, Vault & Trading Rules Backend Modernization

**Status:** Implemented (client). No BFF/DB/storage/native changes. No commits.  
**Tree:** `web-modernization` working tree only.

---

## 1. Implementation changes

| Area | Change |
|------|--------|
| **Backtest trade cache** | `lib/backtest/backtestLabTradeCache.ts` — per-user TTL + single-flight over `rpc_v1_trades_owner_rows`; client `selectBacktestTrades` unchanged |
| **Backtest page** | `app/backtest/page.tsx` — uses cache loader; `force: true` after mutations |
| **Vault preview cache** | `lib/vault/vaultPreviewSessionCache.ts` + `hydrateVaultContentPreviews` — per-user ref cache, avoids duplicate hydration RPCs on warm grid |
| **Tools cache invalidation** | `lib/backendV2/e2ToolsCacheInvalidation.ts` — clears backtest + vault preview on trade invalidation / logout (`appDataCache`) |
| **Trading rules persistence** | `trading_preferences` columns `apply_rules_to_past_trades`, `personal_compliance_target_percent` mapped in `tradingPreferencesStore` (preserve on save) |
| **Compliance parity** | `rulesActiveAt` in `preferenceCompliance.ts` aligned with iOS: no globals without revisions; optional retroactive apply when flag on |
| **Save guard** | `tradingRulesSaveGuard` + `TradingAnalyticsPreferencesSection.saveAll` stale-response protection |
| **Tests** | `npm run test:e2-003-tools` (10 tests) |
| **Staging verify** | `npm run staging:e2-003-verify` |

---

## 2. Native iOS functional parity

| Surface | Model | Web (E2-003) |
|---------|--------|--------------|
| **Backtesting** | Journal `trades` with `mode`/`account_type` backtest | **Same** — no separate run table; cached owner RPC + filters |
| **Vault** | `vault_items` + folders + `rpc_v1_vault_state_batch` | **Same** — list/hydrate unchanged; preview dedupe added |
| **Trading rules** | `trading_preferences` + overrides + revision trigger | **Same tables**; web now reads/writes parity columns; compliance gate matches iOS |
| **Gaps (unchanged)** | iOS setup-tag leaderboard, equity drawdown per account, dashboard mosaic drill-downs | Documented in IMP-12B / MF-026 |
| **Gaps (unchanged)** | iOS list rows without vault thumbnails | Web IMP-11A grid remains ahead |
| **Gaps (unchanged)** | Native UI for `apply_rules_to_past_trades` toggle | Web preserves DB value; no new toggle in E2-003 |

---

## 3. Backtesting persistence architecture

- **No** `backtest_sessions` table — sessions are **UI grouping** (`backtestLabSessions.ts`) over backtest-classified `trades`.
- **Persistence:** ordinary trade + account rows; `reviewed` via direct `trades` update.
- **WP-000E:** no dedicated backtest seed trades in manifest; lab loads from owner RPC like production.

---

## 4. Backtesting calculation reconciliation

- Metrics remain **client-side** (`backtestLabAnalytics`, `backtestLabEquityCurve`, `computePeriodTradeStats`, `computeMaxDrawdown`) on filtered `filteredTrades`.
- No calculation rule changes in this package.

---

## 5. Simulation and journal isolation

- **Server:** analytics RPCs exclude `mode_effective = backtest` (existing migrations).
- **Client:** `selectBacktestTrades` / `excludeBacktestTrades` (`tradeModeFilters`).
- **Dashboard anchor:** staging V3 all net P&L **6769.73** unchanged with `backtest_count: 0` in fixture owner rows (simulation not in journal totals).

---

## 6. Vault retrieval modernization

- Existing **paginated** `vaultListItems` (30) + `VaultHome` load guard preserved.
- **New:** session-scoped preview cache reduces duplicate trade/post/reel fetches when revisiting grid or pagination append.

---

## 7. Thumbnail and media classification corrections

- IMP-11A presentation layer **unchanged** (no new defects found in code review).
- Cache only stores resolved `VaultContentPreview` (public URL helpers — not long-lived signed URLs).

---

## 8. Vault media lifecycle

- Upload/delete contracts unchanged (`VaultProvider`, storage helpers).
- Logout / trade invalidation clears preview cache; no cross-user reuse.

---

## 9. Linked trade behavior

- Unchanged: `resolveVaultFeedPostImageUrl` / `hasResolvableLinkedTrade` / `resolveVaultItemHref`.
- Trade mutations invalidate tools caches so stale trade thumbnails drop on next hydrate.

---

## 10. Trading Rules persistence

- Authoritative store: **`trading_preferences`**, **`trading_preference_account_overrides`**, **`trading_preference_revisions`** (trigger).
- Web upsert path unchanged; **parity columns** now round-trip.

---

## 11. Manual-save and dirty-state behavior

- Existing draft/`JSON.stringify` dirty detection and settings nav guards **preserved**.
- **Added:** save generation guard so slower saves cannot overwrite newer drafts.

---

## 12. Existing analytics integration

- `invalidateTradingPreferenceBundle` still runs on save (scorecard / psychology / dashboard consumers refetch on next load).
- `rulesActiveAt` change affects historical compliance when revisions exist and `applyRulesToPastTrades` is true — matches iOS.

---

## 13. Cache and mutation ownership

| Data | Owner |
|------|--------|
| Backtest owner rows | `backtestLabTradeCache` |
| Backtest UI state | `/backtest` React state + load guard |
| Vault list | `VaultHome` + `VaultProvider` |
| Vault previews | `vaultPreviewSessionCache` |
| Trading rules persisted | Supabase + `tradingPreferenceBundleCache` |
| Trading rules draft | Settings section local state |

---

## 14. Authorization findings (staging)

| Probe | Result |
|-------|--------|
| Vault items (primary) | **1** `trade` row |
| Guest vault | **0** rows; cannot list owner items |
| `trading_preferences` | Readable; **no row** for primary fixture (expected empty default) |
| Owner trade RPC | **87** live-classified rows; **0** backtest in WP-000E |

No service-role probes.

---

## 15. Staging fixture verification

`npm run staging:e2-003-verify` — **pass** on `vasclfbyzwlhngbiwiaq`:

- P&L anchor **6769.73**
- Vault count ≥ 1
- Guest isolation OK

---

## 16. Performance measurements

| Path | Measurement |
|------|-------------|
| `rpc_v1_trades_owner_rows` (staging script) | **~97 ms** (full owner array) |
| Backtest warm revisit (source) | **0 RPC** within 60s TTL when cache hit |
| Vault preview (source) | **0 duplicate hydrate** per `vaultRefKey` per session until invalidation |
| Browser RTV | **Not run** this session |

---

## 17. Feature flag readiness

- No new `NEXT_PUBLIC_BACKEND_V2_*` flags for backtest/vault/rules.
- Rollback: revert cache modules; pages fall back to direct RPC/hydrate.

---

## 18. Test and build results

| Command | Result |
|---------|--------|
| `npm run test:e2-003-tools` | **10 pass** |
| `npm run staging:e2-003-verify` | **Pass** |
| `npx tsc --noEmit` | **Pass** |
| `npm run build` | **Pass** |

---

## 19. Remaining database and fixture dependencies

1. **Backtest fixture trades** — not in WP-000E manifest; PO-authorized seed would enable staging RTV of lab metrics.
2. **`trading_preferences` seed** — primary has no row; compliance RTV uses empty defaults until user saves.
3. **Bounded backtest RPC** — no server-side `mode=backtest` filter on owner rows; full owner fetch remains (cached).

---

## 20. Product decisions requiring authorization

| Topic | Notes |
|-------|--------|
| Web UI for **apply rules to past trades** | Column preserved; toggle still native-only UI |
| **Personal compliance goal %** | Column preserved; web settings UI still omits control |
| Dedicated **backtest session** persistence | Would require new DB contract — not invented here |
| iOS chart depth parity | MF-026 / Phase 3 |

---

## 21. Remaining Phase 3 visual work

- Backtest mosaic charts / drill-downs, vault RTV matrix, settings toggles for new parity fields — deferred.

---

**Stop before E2-004** per batch plan.