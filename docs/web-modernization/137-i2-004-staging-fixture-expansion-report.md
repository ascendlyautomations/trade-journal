# 137 — I2-004 Staging Fixture Expansion Report

**Date:** 2026-12-06  
**Worktree:** `/Users/TradeTraxs/Developer/trade-journal-phase2-integration`  
**Branch:** `phase2/backend-integration`  
**Parents:** [136-i2-003](./136-i2-003-database-correction-preparation.md), [135-i2-002](./135-i2-002-integration-report.md), [129-readiness-audit](./129-pre-batch-5-readiness-audit.md)

**Status:** Executable expansion package **prepared and validated** (SQL build + preflight). **Persistent staging apply not executed** — awaiting `WP000F_EXPAND_CONFIRM=yes` (separate from I2-003 approval).

---

## 1. Staging isolation verification

| Check | Result |
|-------|--------|
| Project ref | `vasclfbyzwlhngbiwiaq` (guards + WP-000E verify) |
| Production blocked | `fobudrkniacatvilbofw` rejected by `guard.mjs` |
| WP-000E anchors (live) | **87** trades, P&L **6769.73**, MF1-01 **250.50** — `staging:wp000e-verify` pass |
| I2-003 SQL applied | **No** — `staging:i2-003-verify` still **fail** (grants, prop firm, room predicate, realtime) |
| External integrations | Not enabled; fixture design uses synthetic URLs and `session_replication_role=replica` |

**Note:** I2-004 fixture seeding is **independent** of I2-003 but **full RTV** (profile bootstrap, prop firm RPC, DM realtime, room message auth after B01) requires I2-003 apply first per [136](./136-i2-003-database-correction-preparation.md).

---

## 2. Fixture architecture

| Layer | Location |
|-------|----------|
| **Baseline (unchanged)** | `supabase/staging/fixtures/wp000e/` — `wp000e:v1` journal + 8 identities |
| **Expansion** | `supabase/staging/fixtures/wp000f/` — `wp000f:v1` namespace |
| **SQL orchestrator** | `wp000f/build-sql.mjs` — dependency-ordered generators |
| **Scenario map** | `wp000f/scenario-matrix.json` |
| **Credentials** | `fixtures/.credentials.local.json` (gitignored; WP-000E seed refreshes passwords) |

Generators: `journal-secondary`, `financial-tools`, `rooms` (C2 plan executable), `messaging`, `social-blocks-activity`, `ai-coach-conditional`.

C2 JSON plan at `wp000e/c2-communication-plan.json` is **superseded in implementation** by `wp000f` rooms generator (same scenarios, deterministic IDs).

---

## 3. Fixture scenario matrix (summary)

| Domain | Coverage | Namespace / owner |
|--------|----------|-------------------|
| Identities | 8 WP-000E roles reused (no new auth users) | `wp000e:v1` |
| Journal analytics | +12 trades on **secondary_pro** only | `wp000f:v1` fingerprints |
| Financial tools | Secondary eval/funded/live accounts, payout cycle, expenses | `wp000f:v1` |
| Trade rooms | Public open + private approval; mod, ban, remove, pending join | slugs `wp000f-*` |
| Messaging | Extended DM (24 msgs) + group (18) + prefs; isolated private-trader conv | `[wp000f:v1]` content prefix |
| Social | Posts, reel stub, notifications, **secondary blocks free** | deterministic UUIDs |
| Feed / stories / vault / broker / backtest | **Deferred** — see §11 | — |
| AI coach | SQL **conditional** on forward migration tables | no OpenAI |

Full matrix: `wp000f/scenario-matrix.json`.

---

## 4. Executable seed implementation

```bash
# Read-only gate + execution summary
TRADETRAXS_ENV=staging npm run staging:i2-004-preflight

# After PO sets WP000F_EXPAND_CONFIRM=yes (staging only)
TRADETRAXS_ENV=staging WP000F_EXPAND_CONFIRM=yes npm run staging:i2-004-seed
```

Writes: `wp000f/.last-apply.sql` (gitignored), `wp000f/manifest.json` (gitignored post-apply).

---

## 5. Verification implementation

```bash
TRADETRAXS_ENV=staging npm run staging:wp000e-verify      # anchors
TRADETRAXS_ENV=staging npm run staging:i2-004-verify   # post-expand
TRADETRAXS_ENV=staging npm run staging:i2-003-verify   # after DB corrections
npm run verify:c2-room-message-row                     # uses wp000f private anchor when manifest present
```

---

## 6. Scoped cleanup

```bash
TRADETRAXS_ENV=staging WP000F_CLEANUP_CONFIRM=yes npm run staging:i2-004-cleanup
```

Deletes only `wp000f:v1` fingerprints, `wp000f-%` room slugs, and tagged content — **never** `wp000e:v1:%` trades.

---

## 7. Side-effect safety assessment

| Risk | Mitigation |
|------|------------|
| Email / push / webhooks | `SET LOCAL session_replication_role = replica` during bulk INSERT |
| Stripe / Apple / OpenAI / brokers / LiveKit | No API calls; no connection rows; no broadcast sessions |
| Affiliate payouts | No affiliate balance mutation in expansion SQL |
| RLS weakening | No policy changes; service-role apply only for seed, **authenticated probes** for auth tests |
| Primary financial anchors | Seed script asserts wp000e trade count + P&L unchanged post-apply |

**Stopped scenarios:** Real storage uploads, broker OAuth, backtesting runs, trading_rules table (schema absent per WP-000E manifest).

---

## 8. Original financial anchor verification

| Metric | Before expand (required) | After expand (required) |
|--------|--------------------------|-------------------------|
| wp000e trade count | 87 | 87 |
| wp000e total P&L | 6769.73 | 6769.73 |
| wp000f secondary net P&L | — | **693.00** (12 trades, deterministic) |

---

## 9. Fixture application results

**Not applied** in I2-004 (approval gate). Preflight execution summary:

| Item | Value |
|------|-------|
| Users created | **0** |
| Users reused | **8** |
| SQL size | ~**35 KB** |
| Est. room messages | **31** |
| Est. secondary trades | **12** |
| Est. DM messages | **24** |
| Storage objects | **0** |
| wp000e rows modified | **None** (primary journal) |

**Known authorization IDs (deterministic, pre-apply):**

- Private room anchor message: `dcc711fb-5ac9-4787-80fe-5abb99e909b0`
- Private room id: from `build-sql` / manifest after seed
- Public visitor message: `da3fb351-312d-4410-8564-f53507050d6f`

---

## 10. Authenticated authorization results

**Pending** post-apply. Expected after seed + **I2-003 B01**:

| Actor | Private anchor `rpc_v1_room_bootstrap_message_row` |
|-------|---------------------------------------------------|
| primary_pro (owner/member) | **allow** |
| secondary_pro (nonmember, pending join) | **deny** (null payload) |
| free_trader (banned public room) | **deny** on public member paths via ban |

---

## 11. Remaining fixture blockers

| Blocker | Impact |
|---------|--------|
| I2-003 not applied | Profile/prop firm RPC RTV; room message predicate; DM realtime publication |
| Forward migration batch C | Feed rotating rank impressions, `is_pinned`, AI coach tables, stories schema parity |
| Storage signing RTV | Reels/stories/vault need PO-approved synthetic uploads (URLs only in v1) |
| Broker / backtest / trading rules | Explicitly unsupported in WP-000E manifest — mock at BFF or defer |

---

## 12. I2-005 handoff

See **[138-i2-005-runtime-fixture-guide](./138-i2-005-runtime-fixture-guide.md)**.

---

## 13. Readiness verdict

| Gate | Verdict |
|------|---------|
| Fixture package build | **READY** |
| Preflight (isolation + anchors) | **PASS** |
| Persistent staging apply | **AWAITING PO** (`WP000F_EXPAND_CONFIRM=yes`) |
| Integrated runtime acceptance (I2-005) | **BLOCKED** until I2-003 apply + fixture expand + verification |

**I2-004 complete.** Stop before I2-005 execution.