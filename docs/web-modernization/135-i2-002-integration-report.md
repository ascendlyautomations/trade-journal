# I2-002 — Combined Phase 2 Branch Integration and Reconciliation

**Status:** Integration merge complete (local). **Not pushed.** I2-003 not started.  
**Worktree:** `/Users/TradeTraxs/Developer/trade-journal-phase2-integration`  
**Branch:** `phase2/backend-integration`

---

## 1. Integration branch and checkpoints

| Role | Branch | SHA |
|------|--------|-----|
| **Integration merge commit** | `phase2/backend-integration` | `d5e800a6e8f5d495c4d12e778be782ac4da7aa40` |
| Parent — main (I2-001) | `web-modernization` | `276a744a9abbb3c4bbff840f62fd0ccbebca4fad` |
| Parent — Batch 3 (I2-001) | `batch3/c2-communication-rooms` | `bfa038b3e032983683fb6e6210032804a783672a` |
| Common ancestor | — | `c368caba099a243dcc77091381dcdcce1c669147` |

Original checkpoint branches remain at I2-001 SHAs (verified unchanged).

---

## 2. Git conflict inventory and resolutions

| Path | Type | Resolution |
|------|------|------------|
| `lib/backendV2/roomRpcCompat.ts` | Content | Union auth strings: `not_participant` **and** `room_access_denied` |
| `package.json` | Content | Merged scripts: main `test:backend-v2` (full list) + Batch 3 `test:batch3-c2*` + `verify:c2-*` + `test:phase2-integration`; kept `test:s2-003-stories`; `test:livekit-phase0` uses **tsx** |
| `lib/UserProfileProvider.tsx` | Auto-merge | Verified union: messaging RT + E2 Batch4 + activity/trade-rooms/community logout |
| `lib/backendV2/versioning.ts` | Auto-merge | Retains `tradeRoomsHome`, `activity`, and P2 analytics/tradesListV2 RPC keys |

No conflict markers remain.

---

## 3. Semantic reconciliations (non-Git)

| Area | Action |
|------|--------|
| **Logout** | `clearAuthState` clears messaging RT, E2 Batch4, activity bootstrap, trade-rooms home, room community (live + sessions) |
| **Messaging** | Main inbox/thread/realtime paths preserved; no duplicate subscription wiring added by merge |
| **roomRpcCompat** | Auth failures do not broaden legacy; both room and DM denial tokens recognized |
| **Flags** | `BackendV2FlagKeys` unchanged defaults (feed + messages ON); extended P2/E2 flags preserved |
| **Test isolation** | `flags.testIsolation.ts` clears all `NEXT_PUBLIC_BACKEND_V2_*` keys; `backendV2.contract.test.ts` uses `BackendV2FlagKeys.length`; profile test no longer reads developer `.env.local` |
| **Fixtures** | Authoritative `supabase/staging/fixtures/wp000e/`; C2 plan at `wp000e/c2-communication-plan.json`; removed duplicate root-level fixture generators from index; `.last-apply.sql` gitignored and not tracked |
| **Docs** | Batch 3 reports renumbered **130–134** (was 115–119 collision with S2/E2); tracker updated in [99](./99-phase-2-program-reconciliation.md) |

---

## 4. Preserved functionality (by ownership)

- **Main:** P2/S2/E2/C2-003 messaging — session, journal, financial, social, DM bootstrap, thread bootstrap, messaging realtime, extended tools, settings/progression.
- **Batch 3:** Trade Rooms home bootstrap, room messages pagination, live hub/registry, activity bootstrap, community/notifications pages, C2 security contracts, staging C2 verify scripts.

---

## 5. Feature flag matrix (combined staging prep — defaults unchanged)

| Flag | Default | DB-blocked fallback notes |
|------|---------|---------------------------|
| `feed`, `messages` | ON | — |
| `messageThreads`, `session`, `profile`, … | OFF | Enable in I2+ only when RPC/grants ready |
| `rooms`, `activity` | OFF | **Fixture-blocked** for full RTV |
| `propFirm` | OFF | **P1-PROP-001** trades grant |
| `dashboardAnalyticsV3`, `tradesList`, … | OFF | Staging local may override; tests isolated |

---

## 6. Fixture and credential protection

- **Committed:** wp000e manifest, generators, C2 **plan** JSON, `.gitignore` for credentials and `.last-apply.sql`.
- **Excluded:** `.env.local`, staging credentials JSON, `.last-apply.sql`, `supabase/.temp/*`.
- **WP-000E anchors** (manifest): 87 trades, **6769.73** P&L, MF1-01 **250.50** — unchanged in source.

`staging:wp000e-verify` requires local gitignored credentials in the integration worktree (not copied by I2-002); run from main worktree or install credentials locally before verify.

---

## 7. Test isolation fix (known I2-001 failures)

| Issue | Root cause | Fix |
|-------|------------|-----|
| Profile flag test | Asserted `NEXT_PUBLIC_BACKEND_V2_PROFILE` present in developer `.env.local` | Replaced with `__withBackendV2EnvIsolatedForTests` default-OFF assertion |
| Flag default count | Hard-coded `15` flags; env leakage for new P2 env keys | Use `BackendV2FlagKeys.length`; extended `flags.testIsolation` key list |

**Result:** `test:backend-v2` **379/379 pass** (after `npm ci` in integration worktree).

---

## 8. Combined regression results (integration worktree)

| Command | Result |
|---------|--------|
| `npm run test:wp000d-isolation` | 23/23 pass |
| `npm run test:backend-v2` | **379/379 pass** |
| `npm run test:phase-h1` | 39/39 pass |
| `npm run test:phase2-integration` | 5/5 pass |
| `npm run test:batch3-c2` | 35/35 pass |
| `npm run test:batch3-c2-security` | 12/12 pass |
| `npm run test:e2-007-batch4` | 25/25 pass |
| `npx tsc --noEmit` | Pass |
| `npm run build` | Pass |
| `staging:wp000e-verify` | **Fixture-blocked** in integration WT without local credentials |

---

## 9. Remaining database blockers (unchanged — I2-003 inputs)

From [128](./128-e2-007-batch4-closure-report.md) and [134](./134-batch-3-c2-009-closure.md):

1. **P1-ROOM-001** — `rpc_v1_room_bootstrap_message_row` membership predicate  
2. **P1-PROP-001** — prop firm bootstrap `trades` permission  
3. **P1-PROF-001** — profile bootstrap / `trades_public_read`  
4. **P2-RT-001** — `conversation_member_preferences` realtime publication  
5. **P2-GRANT-001/002** — broad grants hygiene  
6. **P2-COL-001** — guest billing columns  
7. **P2-FEED-001** — feed rotating rank migrations  

---

## 10. Streaming hotfix status

Separate worktree: `/Users/TradeTraxs/Developer/trade-journal-hotfix-browser-broadcast` @ `f6ecada8`. **Not merged** into Phase 2 integration. No approved Change Share hotfix commit on the Phase 2 checkpoint line; incorporate only after PO verification of `tradeRoomBroadcastScreenOverlaySession` / screen-source switch tests in that worktree.

---

## 11. I2-003 inputs

```text
INTEGRATION_BRANCH=phase2/backend-integration
INTEGRATION_SHA=d5e800a6
INTEGRATION_WORKTREE=/Users/TradeTraxs/Developer/trade-journal-phase2-integration
MAIN_CHECKPOINT=276a744a
BATCH3_CHECKPOINT=bfa038b3
COMMON_ANCESTOR=c368caba
```

Apply staging-only DB corrections per register §9; then integrated staging verify + fixture expansion (PO).

---

## 12. Readiness verdict

| Gate | Verdict |
|------|---------|
| **Database correction review (I2-003)** | **READY WITH CONDITIONS** — integration code complete; blockers documented |
| **Integrated runtime acceptance** | **NOT READY** — DB + fixtures + credentials for verify |
| **Production** | **NOT READY** — P1-ROOM-001 and related |

**Stop before I2-003.**