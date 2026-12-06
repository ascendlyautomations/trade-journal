# E2-004 — Broker Integrations, CSV Import & Trading Account Backend Modernization

**Status:** Implemented (client). No BFF/DB/broker-auth/native changes. No commits.  
**Tree:** `web-modernization` working tree only.

---

## 1. Implementation changes

| Area | Change |
|------|--------|
| **Broker session cache** | `lib/integrations/brokerIntegrationsSessionCache.ts` — 45s TTL, user+provider connection list single-flight, per-connection account payload cache, targeted invalidation |
| **Link-eligible accounts** | `lib/integrations/brokerLinkEligibleAccounts.ts` — `filterAccountsForTradeEntry` + display titles (Tradovate V2 rules) |
| **Import stale guard** | `lib/integrations/brokerImportRequestGuard.ts` — per-mapping generation; stale sync cannot apply to wrong account |
| **Import reconciliation** | `lib/integrations/brokerImportReconciliation.ts` — trades, accounts settings, broker enrichment, copy-trading, broker session cache, financial/analytics/AI/tools invalidation, `ensureAccountsLoaded` |
| **Tradovate settings** | Connection/account cache, import guard + reconcile on confirmed trade writes, disconnect force-refresh, refresh writes account cache, V2 link modal uses shared eligible loader |
| **Rithmic panel** | Same cache/guard/reconcile; `BrokerLinkExistingModal` with loading/error/empty eligible states |
| **CSV import** | `CsvImportPanel` — reconcile after confirmed inserted row IDs only (novel rows / insert response) |
| **Dashboard broker card** | Batch import uses `reconcileBrokerImportMutation` instead of trades-only invalidation |
| **Post-login Tradovate import gate** | Same reconciliation path after batch import |
| **Logout / tools** | `e2ToolsCacheInvalidation` clears broker integrations session cache (wired in E2-003 path) |
| **Tests** | `npm run test:e2-004-broker` (6 tests) |
| **Staging verify** | `npm run staging:e2-004-verify` |

---

## 2. Native iOS functional parity

| Surface | Native | Web (E2-004) |
|---------|--------|----------------|
| **Broker connections** | Shared BFF + `broker_integration_*` tables | **Same** — no competing persistence model |
| **Link existing account** | Eligibility excludes backtest/view-only/archived rules | **Same** — `filterAccountsForTradeEntry` via shared loader + V2 modal |
| **Rithmic link UX** | Structured empty/loading | **Aligned** — was inline select without states; now `BrokerLinkExistingModal` |
| **Tradovate import** | Preview/confirm flow on iOS | **Gap (unchanged)** — web settings still direct sync POST; no preview step invented |
| **CSV dedupe** | Server + client rules | **Same** `csvImportFingerprint` + `filterExistingCsvImportRows` |
| **CSV dedupe vs iOS** | Fingerprint parity on native CSV | **Documented gap** — web has fingerprint path; native CSV may omit (PO) |
| **Copy trading** | `copy_trading_groups` + members | **Unchanged** — cache invalidation on import reconcile only |
| **Disconnect** | Does not delete journal trades | **Preserved** — disconnect BFF untouched |

---

## 3. Broker connection retrieval

- Initial load: **one cached** connections fetch per provider per user per TTL; connected connections hydrate accounts via **cached per-connection** payloads.
- Tradovate and Rithmic caches are **independently keyed** (`tradovate` \| `rithmic`).
- Route revisit within TTL: **no duplicate** connection list flight; expanding a connection uses cached accounts unless refresh/import invalidates that connection.
- Empty vs loading vs error: connection list error banner; link modal distinguishes **loading**, **load error**, **no eligible accounts** (V2 modal copy).
- Sensitive IDs: Tradovate continues **maskBrokerIdentifier** where configured.

---

## 4. Broker account linking

- **Tradovate & Rithmic:** `loadBrokerLinkEligibleAccounts` on modal open.
- **Create & link** flows unchanged (existing modals + BFF link/create endpoints).
- Duplicate link / reassignment: still enforced **server-side** on link POST; client does not pre-empty selector without eligibility filter.
- Disconnect / refresh: Tradovate invalidates connection account cache; reconnect reload uses `force` on connection list after disconnect.

---

## 5. Import lifecycle reconciliation

- **Guard:** `syncingMappingId` + `importGuardRef` prevent double-submit and stale responses (account switch / rapid re-import).
- **Reconcile:** Only when `tradesCreated > 0` or `tradesUpdated > 0` (broker) or `insertedTradeIds.length > 0` (CSV).
- **No reconcile** on “caught up” / zero novel CSV rows — avoids pointless global bumps.
- **Not done in E2-004:** Live broker sync, OAuth, background listeners, auto-sync activation (staging verified **auto_sync_enabled = false**).

---

## 6. CSV parsing and validation

- **Authority unchanged:** `lib/csvTradeParsers.ts`, diagnostics, broker hints, future-date gate, pro/entitlement gates in panel.
- Preview remains **non-persisting** until confirmed import path runs.
- Validation errors: existing row-level diagnostics + failure modal.

---

## 7. Duplicate import protection

- CSV: `importingRef` double-submit guard (pre-existing) + server `filterExistingCsvImportRows`.
- Broker: per-mapping import generation guard.
- Dashboard batch import: still single `importingId` (pre-existing).

---

## 8. Trading account management

- No lifecycle or deletion rule changes.
- Reconcile path calls `ensureAccountsLoaded` + `invalidateTradingAccountsSettingsCache` so Dashboard, Trades, journal surfaces pick up account metadata after imports.
- Account selectors continue to use session bootstrap / `loadTradingAccounts` — no full history fetch for selectors.

---

## 9. Copy-trading account parity

- Staging: **1** copy group, **2** members (WP-000E).
- Import reconcile invalidates `copyTradingGroups` cache only; **no schema or aggregation semantics changed**.

---

## 10. Financial and journal reconciliation

- Uses E2-001 **financial** + **analytics** invalidation, E2-002 **AI** invalidation, E2-003 **tools** invalidation, plus trades cache and enrichment queue for **confirmed** new trade IDs.
- Does not assume partial broker summaries succeeded beyond created/updated counts returned by BFF.

---

## 11. Entitlement consistency

- No new hardcoded limits.
- Existing server gates: `assertAccountAllowsNewTrades`, profile CSV gates, `useProGate`, broker eligibility BFF unchanged.
- **MF-019** Rithmic production gate remains product decision.

---

## 12. Cache and mutation ownership

| Data | Owner |
|------|--------|
| Connection summaries | `brokerIntegrationsSessionCache` (user + provider) |
| Discovered accounts | Same module (user + connectionId) |
| Import in-flight | Component ref + `brokerImportRequestGuard` |
| Post-import | `reconcileBrokerImportMutation` → trades, accounts, financial, analytics, AI, tools, copy-trading, broker cache |
| Logout | `clearBrokerIntegrationsSessionCache` via tools invalidation hook |

No client storage of broker tokens/credentials added.

---

## 13. Authorization and credential security

- Staging verify: showcase guest **cannot** list primary `accounts` or broker connections (count 0).
- BFF/auth paths **not modified**; no service-role used in verify script.
- Real broker OAuth/import **not invoked** in tests or staging verify.

---

## 14. Staging fixture verification

| Anchor | Expected | Observed |
|--------|----------|----------|
| Trade count | 87 | Dashboard/trades RPC path unchanged |
| Total P&L | 6769.73 | **6769.73** |
| MF1-01 P&L | 250.50 | **250.5** |
| Accounts | 5 | **5** |
| Copy group | seeded | **1 group, 2 members** |
| Broker OAuth | not in fixture | **0 connections** |

---

## 15. Performance measurements

| Measure | Source |
|---------|--------|
| Connection list revisit (45s TTL) | **0 extra** fetch when cache warm (unit test single-flight) |
| Concurrent connection load | **1** fetch for parallel callers (test) |
| Broker Integrations initial (browser) | **Not RTV** this session |
| Large CSV preview | **Not benchmarked** — parser unchanged |
| Post-import invalidation | Targeted module imports (no full reload) |

---

## 16. Feature flag readiness

- No new env flags for broker cache/reconcile.
- Rollback: remove cache + reconcile calls; components revert to direct fetch + `invalidateTradesCache` only.

---

## 17. Test and build results

| Command | Result |
|---------|--------|
| `npm run test:e2-004-broker` | **6 pass** |
| `npm run staging:e2-004-verify` | **Pass** |
| `npx tsc --noEmit` | **Pass** |
| `npm run build` | **Pass** |

---

## 18. Remaining database and fixture dependencies

1. **Broker OAuth fixtures** — WP-000E explicitly unsupported; external integration RTV requires PO-authorized seed + mocked BFF in CI.
2. **Tradovate import preview** — needs existing or new BFF preview contract (not added).
3. **`rpc_v1_prop_firm_bootstrap` trades grant** — E2-001 class; unchanged.

---

## 19. External integration verification requirements

- Staging project `vasclfbyzwlhngbiwiaq` only; production `fobudrkniacatvilbofw` blocked.
- Real Tradovate/Rithmic connect, sync, and listener tests remain **disabled** until PO enables external integration window.
- Use deterministic mocks for import lifecycle UI tests.

---

## 20. Product decisions requiring authorization

| Topic | Notes |
|-------|--------|
| **Tradovate web preview/confirm** before import | iOS has flow; web direct sync |
| **iOS CSV fingerprint parity** | Web authoritative fingerprint |
| **Rithmic web production exposure** | MF-019 |
| **Broker fixture seed** for connection/link RTV | Would expand WP-000E manifest |
| **Pending broker link** web UI | If native supports pending state not mirrored on web |

---

## 21. Remaining Phase 3 visual work

- Broker Integrations page layout/visual redesign — explicitly out of scope.
- Settings V2 non-V2 Tradovate link fallback remains for legacy chrome path.

---

**E2-004 complete — proceed to E2-005 when scheduled.**