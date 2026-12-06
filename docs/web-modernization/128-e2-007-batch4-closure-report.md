# E2-007 — Batch 4 Integrated Backend Reconciliation & Acceptance

**Status:** Batch 4 integrated acceptance **complete (client + staging verify)** with **documented database blockers** for prop firm bootstrap and related grant debt.  
**Tree:** `web-modernization` only. **No commits.** Production `fobudrkniacatvilbofw` not queried.  
**Staging:** `vasclfbyzwlhngbiwiaq` — external integrations disabled; WP-000E anchors preserved.

---

## 1. Implementation corrections made during E2-007

| Change | Purpose |
|--------|---------|
| `lib/propfirmPayoutCycles.ts` + `lib/handleSupabaseError.ts` | Relative imports so `propFirmBootstrap.phaseH1.test.ts` runs under `node --test` (alias chain fix) |
| `lib/backendV2/e2Batch4CacheInvalidation.ts` | Single logout helper: tools + settings + progression caches |
| `lib/UserProfileProvider.tsx` | `clearAuthState` calls `invalidateBackendV2Batch4Caches` |
| `lib/backendV2/e2Batch4Wiring.test.ts` | Static integrated wiring checks |
| `lib/phaseH1.routeOwnership.test.ts` | Trades page assertion updated (`tradeListItems.slice`) — post P2-003 V2 pipeline |
| `supabase/staging/scripts/e2-007-verify.mjs` | Orchestrates WP-000E + E2-001–006; classifies prop firm RPC as **db_blocked** |
| `package.json` | `staging:e2-007-verify`, `test:e2-007-batch4` |

---

## 2. E2-001 through E2-006 completion matrix

| Package | Implementation | Automated verification | Auth runtime (staging) | Native functional parity | Security acceptance | Performance | DB readiness | Prod rollout |
|---------|----------------|------------------------|------------------------|----------------------------|---------------------|-------------|--------------|--------------|
| **E2-001** Prop / financial | **Complete** | Pass (H1 + financial tests) | **Partial** — anchors OK; RPC **db_blocked** | Parity on metrics/contracts | Guest empty bundle OK | Source + RPC probe | **Blocked** P1-PROP-001 | **Blocked** until trades grant |
| **E2-002** AI Analyst / Coach | **Complete** | `test:e2-002-ai` pass | `staging:e2-002-verify` pass | BFF history path | BFF auth unchanged | Not browser-RTV | BFF persist OK | Client-ready; prod flags OFF |
| **E2-003** Backtest / Vault / Rules | **Complete** | `test:e2-003-tools` pass | `staging:e2-003-verify` pass | Simulation isolation + rules gate | Owner-scoped loads | Source | Table grants as deployed | Client-ready |
| **E2-004** Broker / CSV / accounts | **Complete** | `test:e2-004-broker` pass | `staging:e2-004-verify` pass | Import mocks; OAuth **PO** | Synthetic connections only | Session cache TTL 45s | No new blockers | External integrations **off** |
| **E2-005** Settings / billing / affiliate | **Complete** | `test:e2-005-settings` pass | `staging:e2-005-verify` pass | Matrix aligns with iOS billing fields | **Finding:** guest may read some billing columns on public profile (RLS PO) | Source | No migration in package | Client-ready |
| **E2-006** Achievements / onboarding | **Complete** | `test:e2-006-progression` 42 pass | `staging:e2-006-verify` pass | Checklist + streak semantics documented | RPC self-scope | Staging RPC timings in 127 | Fixture depth **PO** | Client-ready |

**Release blockers (integrated):** Staging `rpc_v1_prop_firm_bootstrap` **permission denied for table trades**; profile bootstrap **`trades_public_read`** cross-view grant debt; `rpc_v1_room_bootstrap_message_row` authorization (Batch 3); `conversation_member_preferences` realtime publication (C2-003).

---

## 3. Extended tools data ownership matrix (summary)

| Surface | Authoritative source | Active repository / loader | RPC / REST | Legacy fallback | Flag | Cache owner | Mutation owner | Realtime | iOS equivalent | Staging status | DB dependency |
|---------|---------------------|----------------------------|------------|-----------------|------|-------------|----------------|----------|----------------|----------------|---------------|
| Prop Firm | Bootstrap v1 + REST expenses | `propFirmBootstrapRepository` | `rpc_v1_prop_firm_bootstrap` | Multi REST fan-out | `propFirm` | `propFirmBootstrapCache` | Financial invalidation | None | PropFirmRpcBootstrapRepository | RPC **fail** → legacy | **trades** EXECUTE/grant |
| Payouts / withdrawals | Ledger + `account_payout_entries` | P2-004 + financial hooks | V3 analytics + REST | Client aggregates | Analytics flags | Financial + prop firm cache | `accountPayoutEntry`, prop payout RPCs | None | Same | Anchors **6769.73** | — |
| Expenses | `prop_firm_expenses` | `loadPropFirmExpenses` | REST | — | — | Expense gen + financial event | Expense CRUD | None | REST | 3 fixture rows OK | — |
| AI Analyst | BFF + coach messages | BFF routes | `/api/ai/*`, persist-turn | `ai_feedback` | Pro gate | `tradeAnalysisHistoryCache` | Trade invalidation → AI cache | None | DefaultAIRepository | Verify pass | BFF SQL |
| AI Coach | BFF conversations | Coach UI + guards | `/api/psychology-coach` | — | Pro + credits | Request guards | Conversation mutations | None | Same | Verify pass | Credits PO |
| Backtesting | Local simulation rows | `backtestLabTradeCache` | — (isolated) | — | — | Session cache | Tools invalidation | None | Native simulator | Verify pass | — |
| Vault | Storage + metadata | `vaultPreviewSessionCache` | REST + signed URLs | — | — | Per-viewer cache | Tools invalidation | None | VaultRepository | Verify pass | Storage policies |
| Trading Rules | `user_trading_rules` | Settings save + guards | REST | — | — | Draft + guard | `tradingRulesSaveGuard` | None | Native rules | Verify pass | Column parity |
| Broker integrations | Connection tables | `brokerIntegrationsSessionCache` | BFF integrations | — | Env gates | 45s TTL single-flight | `brokerImportReconciliation` | WS **disabled** | Broker repos | Synthetic OK | OAuth **PO** |
| CSV import | Parser + import API | `CsvImportPanel` + reconcile | BFF import | — | Entitlements | Import guard gen | Same reconcile fan-out | None | Phase gap (mapping) | Parser fixtures | — |
| Settings / profile | `profiles` + session bootstrap | `settingsMutationReconciliation` | RPC session + REST | — | `settings` | Session bootstrap patch | Profile save guard | Profile RT | SettingsRepository | Verify pass | Guest billing columns |
| Billing / entitlements | `profiles` + Stripe BFF | `billingEntitlementClient` | BFF checkout/portal | — | — | Client snapshot | Subscription reconcile | None | StoreKit + Stripe | Verify pass | Privileged fields RLS |
| Affiliate | Affiliate tables | `affiliateDataRepository` | REST | — | — | Session cache | Settings tab load | None | AffiliateRepository | Verify pass | — |
| Achievements | Achievements + RPC tab | `userAchievementsCache` | `rpc_v1_profile_tab_achievements` | REST | — | Single-flight | `progressionMutationReconciliation` | None | AchievementsRepository | Verify pass | Fixture depth |
| Onboarding | `rpc_v1_getting_started_signals` | Checklist hooks | RPC + signals | Local checklist | — | Sticky progress local | Progression reconcile | None | GettingStarted | Verify pass | — |

Adoption rule: repositories are **adopted** only where the page/hook imports them under the relevant flag and does not parallel-hydrate legacy for the same scope when V2 is active.

---

## 4. Integrated financial reconciliation

| Check | Result |
|-------|--------|
| WP-000E trade count | **87** (unchanged) |
| WP-000E total P&L | **6769.73** (`staging:wp000e-verify`, e2-001 dashboard probe) |
| MF1-01 trade P&L | **250.50** (manifest) |
| Dashboard vs journal scope | V3 `all` preset authoritative when flags ON (P2-004/005) |
| Prop firm vs affiliate | Affiliate commissions **not** mixed into prop portfolio net (E2-001 §4) |
| Backtest vs journal | `excludeBacktestTrades` on trades page and checklist signals (E2-003/E2-006) |
| Copy-trading aggregation | `dedupeCopyTradedTradesForMetrics` on trades; import reconcile bumps financial |
| Account archival / delete | Account cache + financial invalidation paths wired (E2-001/004) |
| Expense associations | 3 manifest expenses match DB (e2-001 verify) |
| Unresolved discrepancy | Prop firm **RPC path** cannot validate account-scoped trade sums on staging until **P1-PROP-001** fixed; legacy path remains authoritative on staging for prop metrics |

No fixture records were modified to pass calculations.

---

## 5. Mutation impact matrix (Batch 4 extensions)

| Mutation | Write contract | Affected records | Optimistic | Cache patch / invalidation | Dependent features | Realtime | Failure / stale |
|----------|----------------|------------------|------------|----------------------------|--------------------|----------|-----------------|
| Trade CRUD | REST / existing | `trades`, accounts | Partial UI | `invalidateTradesCache` → financial, analytics, AI, tools, **achievements**, streaks | Dashboard, calendar, prop, analyst | — | `loadGeneration` on logout |
| CSV / broker import | BFF import | trades, accounts, broker meta | Progress UI | `reconcileBrokerImportMutation` full fan-out | All journal + progression | — | Import guard generation |
| Account CRUD / archive | REST | `trade_accounts` | — | `invalidateAccountsCache` + financial | Prop, withdrawals, copy groups | — | — |
| Evaluation → funded | REST + prop flows | accounts | — | Financial invalidation | Prop firm bootstrap | — | — |
| Copy group mutations | REST | groups / members | — | Trades refresh + accounts | Trades filters | — | — |
| Payout / withdrawal | RPC + ledger REST | payouts, entries | — | `invalidateBackendV2FinancialCaches` | Prop page, withdrawals, achievements payout types | — | — |
| Expense CRUD | REST | expenses | — | Financial + expense cache gen | Expense tracker, prop portfolio | — | — |
| AI analysis persist | BFF | coach / feedback tables | — | AI cache clear on trade invalidation | Analyst page | — | Analyst/coach request guards |
| AI Coach send | BFF | conversations | — | Targeted history cache | Coach threads | — | Conversation guard |
| AI credits | Server | profile credits | — | Subscription reconcile (E2-005) | Coach gate | — | — |
| Backtest local | Client | session only | — | Tools cache | — | — | — |
| Vault upload/delete | Storage + REST | vault items | — | Tools cache | Vault previews | — | Signed URL TTL |
| Trading rules save | REST | `user_trading_rules` | Draft | Save guard | Compliance analytics | — | Save guard generation |
| Profile / privacy | REST | `profiles` | Session patch | `reconcileSettingsProfileMutation` + social + progression | Feed visibility, profile bootstrap | Profile channel | Profile save guard |
| Notification prefs | REST | prefs | — | Session/settings | — | — | Guest blocked (verify) |
| Subscription checkout | Stripe BFF | membership fields | — | `reconcileSubscriptionEntitlementMutation` | All Pro gates | — | — |
| Affiliate apply/state | REST | affiliate rows | — | Affiliate cache invalidation | Settings affiliate tab | — | — |
| Achievement unlock | Server/triggers | achievements | — | `reconcileUserProgressionMutation` | Profile tab, streaks | — | — |
| Onboarding complete | REST / RPC signals | profile + signals | Sticky local | Progression reconcile | Getting started UI | — | — |

No application-wide `clearAppDataCache` on ordinary mutations except logout/account switch.

---

## 6. Integrated cache ownership

- **User-scoped:** `appDataCache` trades/accounts; session user caches; achievements/streaks; broker connections (per user).
- **Account-scoped financial:** Prop firm bootstrap cache keyed by viewer; financial invalidation scopes `prop_firm_bootstrap`, expenses, ledger.
- **Trade-scoped AI:** `tradeAnalysisHistoryCache`.
- **Conversation-scoped:** AI coach request guards (not global store).
- **Backtest / vault:** Isolated session caches cleared via `e2ToolsCacheInvalidation` and `clearAppDataCache`.
- **Settings / billing / affiliate:** `e2SettingsCacheInvalidation` on logout.
- **Progression:** `e2ProgressionCacheInvalidation` on logout (also redundant with `clearAllSessionUserDataCaches` for many paths).
- **Single-flight:** Prop firm bootstrap, broker connections, achievements load, reels by trade ids.
- **Stale protection:** Import guard, analyst/coach guards, profile save guard, trading rules save guard, backend V2 RPC stale rejection.

**Consolidation:** No new global profile/financial store introduced. `invalidateBackendV2Batch4Caches` reduces duplicate logout imports.

**Competing loaders noted:** Profile trades tab still REST `trades_public_read` while bootstrap RPC blocked (S2-002); trades list V2 when flags ON vs legacy `useCachedTrades` — mutually gated by `tradesListV2Eligible`.

---

## 7. Logout and account-switch verification

`UserProfileProvider.clearAuthState` (verified source):

- Bumps `loadGeneration` (stale in-flight drop).
- Clears journal (`clearAppDataCache` → trades/accounts + AI + tools), explore/stories, social trade cache, image URL cache, prefetch sessions.
- Resets messaging realtime + inbox + room sessions + thread caches/aliases/read lifecycle/scroll.
- Clears session user data caches, **Batch 4** caches (tools, settings, progression), V2 bootstraps (session, dashboard, feed, messaging, rooms, threads, prop firm).
- Profile bootstrap invalidation per signed-out user id; feed/conversation user-scoped clears.

**Batch 3 future:** Room bootstrap cache (`clearAllRoomSessions`) and Activity notification caches must merge without duplicate messaging subscriptions (see §16).

**Gap (documented, not release-blocking):** Dedicated `invalidateBackendV2FinancialCaches` on logout is covered indirectly via `clearPropFirmBootstrapCache` + `clearAppDataCache`; no separate financial epoch store.

---

## 8. Consolidated entitlement matrix

Authoritative client resolution: `billingEntitlement.test.ts`, `entitlementResolutionMatrix.test.ts`, `useProGate`, server `requireProEntitlement` on BFF.

| Persona | Accounts / trades limits | CSV import | Broker integrations | Prop / financial history | AI Analyst / Coach / credits | Backtest / Vault / Rules | Psychology / scorecard | Achievements / onboarding | Social / export |
|---------|--------------------------|------------|---------------------|--------------------------|------------------------------|--------------------------|--------------------------|---------------------------|-----------------|
| Free | Slot RPC + gates | Limited | Gated / env | Partial history gates | Blocked or limited | Gated per feature | Gated | Available with limits | Base social |
| Trial | Pro via `isProActive` | Pro allowances | As Pro when enabled | Full | Pro | Pro | Pro | Full | As Pro |
| Active Pro | Full | Full | Env + entitlement | Full | Full + credits | Full | Full | Full | Full |
| Canceled active period | Pro until period end | Same | Same | Same | Same | Same | Same | Same | Same |
| Expired | Free resolution | Free | Free | Historical gates | Blocked | Blocked | Blocked | Read-mostly | Per policy |
| Lifetime / promo / demo | Snapshot + demo isolates | Demo isolated | **Off** on staging | Demo datasets | Demo policies | Demo | Demo | Demo checklist | Showcase |

**Contradictions corrected in Batch 4:** None that change product contract; E2-005 wired subscription reconcile after checkout.

**Product decision register (consolidated):** Guest billing column visibility; Tradovate/Rithmic production OAuth; export/delete eligibility for expired tiers; backtest trades in achievement milestones (E2-006); CSV manual mapping phase (MF-030).

---

## 9. Native iOS functional parity (Batch 4)

| Feature | Classification |
|---------|----------------|
| Prop firm bootstrap RPC + applier | Implemented; web runtime **unverified** on staging RPC (DB blocked) |
| Prop metrics / payout cycles | Implemented + automated (metrics tests) |
| Expenses / withdrawals ledger | Implemented; staging anchors verified |
| AI Analyst coach history | Implemented; automated + staging verify |
| AI Coach guards / credits | Implemented; BFF parity |
| Backtest isolation | Implemented + automated |
| Vault preview cache | Implemented; IMP-11 parity path |
| Trading rules compliance gate | Implemented + automated |
| Broker session cache + import reconcile | Implemented; external **blocked** |
| CSV import lifecycle | Implemented; mapping parity **Phase 3 / product** (MF-030) |
| Settings profile/privacy reconcile | Implemented |
| Billing / affiliate UI | Implemented; Connect **PO** |
| Achievements / streaks / checklist | Implemented; staging RPC OK |
| Onboarding signals RPC | Implemented |

---

## 10. Consolidated Phase 2 database correction register (Batch 5 plan)

| ID | Object | Staging behavior | Migration / repo | Expected behavior | Security | Web impact | iOS impact | Minimum fix | Verify | Rollback | Order |
|----|--------|------------------|------------------|-------------------|----------|------------|------------|-------------|--------|----------|-------|
| **P1-PROP-001** | `rpc_v1_prop_firm_bootstrap` → `trades` | permission denied | `supabase/migrations/*prop_firm*` | INVOKER read owner trades via policy/grant | No broad anon grants | Prop V2 flag usable on staging | Same RPC | Grant/predicate per migration intent | `staging:e2-001-verify` ok | Revert grant | Before prop flag RTV |
| **P1-PROF-001** | `trades_public_read` / profile bootstrap | private cross-view denied | Profile/bootstrap SQL | Viewer-safe projection | RLS unchanged | Profile bootstrap flag | iOS uses RPC | Staging grant alignment PO | private_trader probe | Revoke grant | With profile flag |
| **P1-ROOM-001** | `rpc_v1_room_bootstrap_message_row` | auth gap (prod blocker) | Room migrations (Batch 3) | Message row only for members | **Release blocker** if exploited | Trade Rooms | iOS | Predicate review; no SD shortcut | Room security tests | Disable RPC | Batch 3 + 5 |
| **P2-RT-001** | `conversation_member_preferences` publication | not in `supabase_realtime` | Forward migration manifest #16 | Cross-device read sync | RLS `auth.uid()` filter | Messaging read patches | iOS dm-read | `alter publication ... add table` | Realtime RTV | Remove from publication | After C2-003 merge |
| **P2-GRANT-001** | Broad authenticated table grants | Staging drift suspected | 98-manifest | Least privilege | Audit advisors | All REST paths | Both | Trim staging-only drift | advisors + negative probes | Restore from backup | Batch 5 hygiene |
| **P2-GRANT-002** | Broad authenticated EXECUTE on RPCs | Inventory 86 RPCs | versioning registry | Explicit EXECUTE per role | Prevent privilege escalation | RPC flags | iOS | Document + trim drift | RPC probe suite | — | With grants |
| **P2-FEED-001** | Feed rotating rank migrations | Not deployed | S2-001 migrations | Impression tables | — | `feedRotatingRank` OFF | iOS optional | Apply forward migrations | feed bootstrap | — | Before rank flag |
| **P2-AI-001** | AI persistence tables | BFF-dependent | AI SQL | Owner-only writes | Credits/admin fields protected | Analyst/coach | iOS | RLS review (existing) | BFF negative tests | — | Ongoing |

**No database changes applied in E2-007.**

---

## 11. Security findings and release blockers

| Finding | Severity | Remediation |
|---------|----------|-------------|
| Cross-user data via broken room message RPC | **Release-blocking** (if confirmed exploitable) | P1-ROOM-001 — Batch 3/5 DB review |
| `rpc_v1_prop_firm_bootstrap` fails closed → legacy path | Medium (staging) | No data leak; fails to legacy REST |
| Guest reads some billing columns on public profile | Medium (PO) | RLS column policy — not client-fixed in E2-005 |
| Ordinary users cannot mutate entitlement/admin fields | Verified via existing BFF + RLS patterns | Continue negative probes in Batch 5 |
| Service role not used for user auth demos | Verified | — |

Unauthorized mutations were not persisted during verify scripts.

---

## 12. Consolidated staging fixture expansion plan (Batches 1–4)

**Reuse WP-000E:** primary_pro (87 trades, anchors), expense rows (3), guest showcase, private_trader (authorization probes).

**Deterministic identifiers:** See `supabase/staging/fixtures/wp000e/manifest.json` — **do not mutate anchors**.

**Future expansion (not executed in E2-007):**

| Domain | Required for | Reuse | New (PO) |
|--------|--------------|-------|----------|
| Prop payout cycles | Prop RPC RTV post P1-PROP-001 | accounts | Multi-cycle dates |
| AI histories | Analyst/coach pagination RTV | sample trades | Long coach threads |
| Backtest / vault | Media + metadata | — | Vault signed URL rows |
| Broker | Import reconcile | synthetic connection metadata | No live OAuth |
| Subscription states | Entitlement matrix RTV | primary_pro | trial-only, expired, canceled-active |
| Achievements | Milestone matrix | 1 achievement row | Variety bundle |
| Messaging / rooms | Batch 3 merge | existing DM fixtures | member_preferences RT |

**Cleanup:** Verify scripts read-only; no persistent fixture expansion run.

---

## 13. Performance measurements and limitations

| Route / area | Evidence type | Notes |
|--------------|---------------|-------|
| Prop firm | RPC probe fail | **No** V2 perf claim on staging |
| E2-002 / 003 / 006 | Staging verify timings in child reports | Authenticated RPC only |
| Broker cache | Unit test 17ms single-flight | Not browser |
| Achievements duplicate fetch | Fixed `useUserAchievements` deps | Source |
| Full browser HAR | **Not run** | Blocker: no automated auth browser in CI for Batch 4 matrix |

Warm revisit and cache-hit behavior: **source-verified** via cache modules; not independently measured in browser this package.

---

## 14. Consolidated Phase 2 feature flag matrix

See `lib/backendV2/flags.ts` for defaults. Production defaults preserved (feed + messages ON; others OFF).

| Flag | Default | Staging dev typical | Consumer | DB contract | Legacy on failure | Rollback |
|------|---------|---------------------|----------|-------------|-------------------|----------|
| `propFirm` | OFF | ON in `.env.local` | Prop firm page | `rpc_v1_prop_firm_bootstrap` | REST fan-out | env `0` + `forceLegacy` session |
| `dashboardAnalyticsV3` | OFF | ON for WP-000E | Dashboard | V3 RPCs | Client aggregates | env |
| `tradesList` / `tradeJournalSummaryV2` | OFF | ON for journal RTV | Trades page | trades list v2 | fullHistory cache | env |
| `settings` | OFF | Partial | Settings bootstrap | session/settings RPC | REST profile | env |
| `session` | OFF | Staging matrix | Shell | `rpc_v1_session_bootstrap` | Legacy loaders | env |
| `feed` / `messages` | ON | ON | Feed / inbox | v1/v2 bootstraps | Legacy (feed unlikely) | env `0` |
| `feedRotatingRank` | OFF | OFF | Feed rank | Migrations **P2-FEED-001** | v1 rank | env |
| `profile` | OFF | Mixed | Profile tabs | bootstrap + tabs | REST | env |
| `messageThreads` | OFF | OFF | DM thread | thread bootstrap | Legacy thread | env |

**Stale flags:** None removed; `messageThreads` remains intentionally OFF until Batch 3 thread merge.

---

## 15. Regression test and build results

| Command | Result |
|---------|--------|
| `npm run test:e2-007-batch4` | **25 pass** |
| `npm run test:e2-002-ai` … `test:e2-006-progression` | **All pass** (76 tests total across suites) |
| `npm run test:phase-h1` | **39 pass** (after trades ownership assertion fix) |
| `npm run staging:e2-007-verify` | **Pass** (e2-001 **db_blocked** prop firm) |
| `npx tsc --noEmit` | **Pass** |
| `npm run build` | **Pass** |

**Not re-run in E2-007 (unchanged from prior packages):** full `test:backend-v2`, `test:lib-units`, `test:s2-005-integrated` — recommend Batch 5 combined CI slice.

---

## 16. Batch 3 integration handoff

**Do not merge Batch 3 tree in Batch 4.** Overlaps:

| Area | Batch 4 ownership | Batch 3 merge rule |
|------|-------------------|--------------------|
| `UserProfileProvider` logout | + `e2Batch4CacheInvalidation` | Merge once; keep single realtime reset |
| Backend V2 flags | Extended tools flags documented | Union flag consumers; no duplicate defaults |
| Messaging realtime | C2-003/C2-005 authoritative | **No second** inbox subscription |
| Global unread | `dm_unread_total` patch (S2-001) | Batch 3 must not add parallel unread RPC |
| Rooms / Activity | `clearAllRoomSessions` on logout | Batch 3 adds Activity cache clear + room bootstrap |
| Versioning registry | Unchanged contracts | Coordinate `messageThreads` / `rooms` activation |
| Staging scripts | `e2-007-verify` | Add `batch5-integrated-verify` orchestrator |
| Docs numbering | 128 closure | Batch 3 uses 129+ |

---

## 17. Remaining product decisions

Consolidated from E2-004–006 and master register: Tradovate/Rithmic production enablement; guest billing column exposure; achievement milestone rules with backtests; CSV mapping parity; affiliate Connect live payouts; data export for expired tiers; prop firm graduation accounting edge cases.

---

## 18. Phase 3 presentation-only backlog

Visual/responsive polish (light/dark/OG), sidebar collapse, loading/empty states, achievements overflow UI (MF-028), trades mobile search scope (documented in IMP-03A), explore/leaderboard polish — **not** substitutes for DB or authorization fixes above.

---

## 19. Remaining authenticated runtime verification

| Item | Blocker |
|------|---------|
| Prop firm V2 end-to-end in browser | P1-PROP-001 |
| Profile bootstrap V2 private view | P1-PROF-001 |
| Browser perf HAR matrix | Automation harness |
| Room message row RPC | P1-ROOM-001 |
| DM read cross-device | P2-RT-001 |

---

## 20. Batch 5 readiness assessment

**Ready:** Client mutation reconciliation, cache ownership, logout integration for Batch 4 surfaces, entitlement wiring, automated regression slices, staging orchestrator, WP-000E anchors intact.

**Not ready for production rollout:** Prop firm and profile bootstrap RPC grants on staging; room message authorization; realtime publication gaps; broad grant hygiene; combined Batch 3 messaging/rooms merge; browser performance acceptance.

**Recommended Batch 5 entry:** Apply consolidated DB correction plan (§10) on staging only → re-run `staging:e2-007-verify` with `e2-001` **ok** → merge Batch 3 handoff (§16) → enable integrated flag matrix behind preview → expand fixtures (§12) without touching anchors.

---

## References

- [122-e2-001](./122-e2-001-implementation-report.md) · [123-e2-002](./123-e2-002-implementation-report.md) · [124-e2-003](./124-e2-003-implementation-report.md) · [125-e2-004](./125-e2-004-implementation-report.md) · [126-e2-005](./126-e2-005-implementation-report.md) · [127-e2-006](./127-e2-006-implementation-report.md)  
- [07-protected-dependency-registry](./07-protected-dependency-registry.md) · [103-phase-2-staging-contract-readiness](./103-phase-2-staging-contract-readiness.md) · [121-c2-003](./121-c2-003-dm-read-realtime-parity.md)

**Stop before Batch 5 execution.**